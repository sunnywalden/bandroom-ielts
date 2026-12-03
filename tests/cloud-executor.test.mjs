// V3 C2: Cloud review executor tests against real SQLite migrations.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { randomUUID } from "node:crypto";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env={};");
    if (specifier === "@/db") {
      return mock("export function getDb(){throw new Error('not used')};export function getTenantDb(){throw new Error('not used')};export function drizzleFromBinding(){throw new Error('not used')};");
    }
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const sql = new DatabaseSync(":memory:");
for (const file of readdirSync("drizzle").filter(n => n.endsWith(".sql")).sort()) {
  sql.exec(readFileSync("drizzle/" + file, "utf8"));
}
function statement(query, args = []) {
  return {
    bind: (...values) => statement(query, [...args, ...values]),
    async first() { const row = sql.prepare(query).all(...args)[0]; return row ? { ...row } : null; },
    async all() { return { results: sql.prepare(query).all(...args).map(row => ({ ...row })) }; },
    run() { const res = sql.prepare(query).all(...args); return { results: res, meta: { changes: Number(sql.prepare("SELECT changes() AS n").get().n) } }; },
  };
}
const d1 = {
  prepare: query => statement(query),
  async batch(statements) {
    sql.exec("BEGIN");
    try {
      const results = statements.map(st => st.run());
      sql.exec("COMMIT");
      return results;
    } catch (err) {
      sql.exec("ROLLBACK");
      throw err;
    }
  },
};

const {
  CloudExecutorError,
  DAILY_BUDGET_CAP_MICRO_CNY,
  allowCloudModelCall,
  cloudExecutorMode,
  hasSupportedAudioHeader,
  processWorkplaceQueueBatch,
  processWorkplaceQueueMessage,
  recordCircuitFailure,
} = await import("../lib/executor/cloud-review.ts");
const { cnyToMicroCny, utcDay } = await import("../lib/cost-ledger.ts");
const { recordCloudModelInvocation } = await import("../lib/review-tasks.ts");

const NOW = 1_800_000_000_000;
const DAY = utcDay(NOW);

function reset() {
  sql.exec(`
    DELETE FROM review_tasks;
    DELETE FROM review_jobs;
    DELETE FROM review_receipts;
    DELETE FROM teacher_feedback;
    DELETE FROM analysis_events;
    DELETE FROM user_cost_ledger;
    DELETE FROM executor_circuit_state;
    DELETE FROM service_heartbeats;
    DELETE FROM workplace_profile;
  `);
}

function makeBucket(initial = {}) {
  const objects = new Map(Object.entries(initial));
  return {
    putObject(key, bytes) { objects.set(key, bytes); },
    async get(key) {
      const data = objects.get(key);
      if (!data) return null;
      return {
        size: data.byteLength,
        async arrayBuffer() { return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength); },
      };
    },
  };
}

function seedTask({
  taskId = "task-" + randomUUID(),
  userId = "user-a",
  kind = "text",
  contextKind = "workplace",
  recordingId = null,
  response = "I pushed the payment retry patch and will monitor staging before 4 PM SGT.",
  criteria = ["给出当前进展或具体结果", "说明下一步动作与时间点"],
  createdAt = NOW - 5_000,
  attempts = 0,
  state = "queued",
  nextAt = null,
  lastError = null,
  claimedBy = null,
  leaseUntil = null,
} = {}) {
  const jobId = "v2:" + randomUUID();
  const snapshot = {
    sourceId: "v2:src",
    attempt: {
      id: jobId,
      day: 0,
      field: kind === "speaking" ? "workplaceSpeak" : "workplaceWrite",
      index: 0,
      stage: kind === "speaking" ? "speak" : "write",
      title: "standup-backend",
      kind: "subjective",
      response,
      recordingId,
    },
    context: {
      contextKind,
      surface: "standup",
      roleLens: "backend",
      successCriteria: criteria,
      registerLadders: [],
    },
  };
  sql.prepare("INSERT INTO review_jobs (id, user_id, day, submission_key, request_hash, revision, snapshot, created_at) VALUES (?,?,?,?,?,?,?,?)")
    .run(jobId, userId, 0, randomUUID(), "a".repeat(64), 1, JSON.stringify(snapshot), new Date(createdAt).toISOString());
  sql.prepare(`INSERT INTO review_tasks
    (id, review_job_id, user_id, kind, context_kind, attempt_id, day, attempt_revision, recording_id, stage, state, fence, attempts, next_at, last_error, claimed_by, claimed_client_run_id, lease_until, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,'read_input',?,0,?,?,?,?,?,?,?,?)`)
    .run(
      taskId, jobId, userId, kind, contextKind, jobId, 0, 1, recordingId,
      state, attempts, nextAt ?? createdAt, lastError, claimedBy,
      claimedBy, leaseUntil, createdAt, createdAt,
    );
  return { taskId, jobId, userId };
}

test("cloudExecutorMode defaults to local and supports cloud/hybrid/none", () => {
  assert.equal(cloudExecutorMode({}), "local");
  assert.equal(cloudExecutorMode({ BANDROOM_EXECUTOR: "cloud" }), "cloud");
  assert.equal(cloudExecutorMode({ BANDROOM_EXECUTOR: "hybrid" }), "hybrid");
  assert.equal(cloudExecutorMode({ BANDROOM_EXECUTOR: "none" }), "none");
  assert.equal(DAILY_BUDGET_CAP_MICRO_CNY, cnyToMicroCny(20));
});

test("processWorkplaceQueueMessage ignores non-workplace IELTS tasks and verifies userId against DB row", async () => {
  reset();
  const ielts = seedTask({ userId: "u1", contextKind: "ielts" });
  const resIelts = await processWorkplaceQueueMessage(
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { taskId: ielts.taskId, userId: "u1" },
    { now: () => NOW },
  );
  assert.equal(resIelts.outcome, "non_workplace");

  const wp = seedTask({ userId: "u1", contextKind: "workplace" });
  const mismatch = await processWorkplaceQueueMessage(
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { taskId: wp.taskId, userId: "u2" },
    { now: () => NOW },
  );
  assert.equal(mismatch.outcome, "user_mismatch");
  assert.equal(sql.prepare("SELECT state FROM review_tasks WHERE id=?").get(wp.taskId).state, "queued");
});

test("spoken cloud review completes with transcript-only analysisTier, Starter cap, and receipt", async () => {
  reset();
  const recId = "rec-webm-1";
  sql.prepare("INSERT INTO workplace_profile (user_id, start_level, updated_at) VALUES (?, ?, ?)").run("u1", "starter", NOW);
  const { taskId, jobId } = seedTask({
    userId: "u1",
    kind: "speaking",
    contextKind: "workplace",
    recordingId: recId,
    response: "",
  });
  // Valid WebM EBML header
  const webmBytes = new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81, 0x01]);
  assert.equal(hasSupportedAudioHeader(webmBytes), true);
  const bucket = makeBucket({ ["workplace/u1/" + recId]: webmBytes });

  let sawStarterPrompt = false;
  const res = await processWorkplaceQueueMessage(
    { DB: d1, BUCKET: bucket, BANDROOM_EXECUTOR: "cloud" },
    { taskId, userId: "u1" },
    {
      now: () => NOW,
      transcribe: async () => ({ text: "I deployed the payment fix and I will monitor logs until 4 PM." }),
      completeLlm: async (msgs) => {
        sawStarterPrompt = msgs.system.includes("Starter-level pacing rule");
        return {
          attempt: jobId,
          evidence: `"I deployed the payment fix" (${recId})`,
          feedback: [
            "（一）评估",
            "- 给出当前进展或具体结果：观察到 — 你在转写里明确说明了 \"I deployed the payment fix\"。",
            "- 说明下一步动作与时间点：观察到 — 说明了 \"monitor logs until 4 PM\"。",
            "总体判断：基于转写文本，未做声学分析。表达清晰且可落地。",
            "（二）精确引文",
            "\"I deployed the payment fix and I will monitor logs until 4 PM.\"",
            "（三）建议改写",
            "I deployed the payment fix and will keep an eye on logs until 4 PM.",
            "（四）修改原因",
            "1. 表达简洁直接。",
            "（五）下一步",
            "用同一句尾再口头复述一次 \"until 4 PM\"。",
          ].join("\n"),
        };
      },
    },
  );
  assert.equal(res.outcome, "completed");
  assert.equal(sawStarterPrompt, true);

  const taskRow = sql.prepare("SELECT state, fence FROM review_tasks WHERE id=?").get(taskId);
  assert.equal(taskRow.state, "completed");
  const fb = sql.prepare("SELECT analysis_json FROM teacher_feedback WHERE review_task_id=?").get(taskId);
  assert.equal(JSON.parse(fb.analysis_json).analysisTier, "transcript-only");
  const receipt = sql.prepare("SELECT payload_json FROM review_receipts WHERE task_id=?").get(taskId);
  assert.equal(JSON.parse(receipt.payload_json).analysisTier, "transcript-only");
  const cost = sql.prepare("SELECT spent_micro_cny FROM user_cost_ledger WHERE user_id=? AND utc_day=?").get("u1", DAY);
  assert.equal(cost.spent_micro_cny, cnyToMicroCny(0.10));
});

test("permanent audio decode/format failure moves task straight to blocked without consuming budget", async () => {
  reset();
  const recId = "bad-audio";
  const { taskId } = seedTask({ userId: "u1", kind: "speaking", recordingId: recId });
  const bucket = makeBucket({ ["workplace/u1/" + recId]: new Uint8Array(16).fill(0) });
  const res = await processWorkplaceQueueMessage(
    { DB: d1, BUCKET: bucket, BANDROOM_EXECUTOR: "cloud" },
    { taskId, userId: "u1" },
    { now: () => NOW },
  );
  assert.equal(res.outcome, "blocked");
  assert.equal(res.code, "invalid_audio_format");
  const taskRow = sql.prepare("SELECT state, last_error FROM review_tasks WHERE id=?").get(taskId);
  assert.equal(taskRow.state, "blocked");
  assert.equal(taskRow.last_error, "invalid_audio_format");
});

test("hybrid mode defers fresh speaking task (< 15s) when local heartbeat is fresh, then claims after 15s", async () => {
  reset();
  const recId = "rec-hybrid";
  const { taskId, jobId } = seedTask({ userId: "u1", kind: "speaking", recordingId: recId, createdAt: NOW - 10_000 });
  const bucket = makeBucket({
    ["workplace/u1/" + recId]: new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0, 0, 0, 0, 0, 0, 0, 0]),
  });
  sql.prepare(`INSERT INTO service_heartbeats
    (service_id, generation, client_run_id, started_at, last_success_at, next_expected_at, status, detail, processed, updated_at)
    VALUES ('coach-runner', 1, 'run-1', ?, ?, ?, 'running', NULL, 0, ?)`)
    .run(NOW - 30_000, NOW - 10_000, NOW + 60_000, NOW - 10_000);

  const retries = [];
  const acks = [];
  await processWorkplaceQueueBatch(
    {
      messages: [{ body: { taskId, userId: "u1" }, retry: opts => retries.push(opts), ack: () => acks.push("ack") }],
    },
    { DB: d1, BUCKET: bucket, BANDROOM_EXECUTOR: "hybrid" },
    { now: () => NOW },
  );
  assert.deepEqual(retries, [{ delaySeconds: 15 }]);
  assert.equal(acks.length, 0);

  // 20s later (> 15s): cloud picks it up even with heartbeat still online.
  const later = NOW + 20_000;
  const resLater = await processWorkplaceQueueMessage(
    { DB: d1, BUCKET: bucket, BANDROOM_EXECUTOR: "hybrid" },
    { taskId, userId: "u1" },
    {
      now: () => later,
      transcribe: async () => ({ text: "I pushed the payment retry patch and will monitor staging before 4 PM SGT." }),
      completeLlm: async () => ({
        attempt: jobId,
        evidence: `"I pushed the payment retry patch" (${recId})`,
        feedback: "（一）评估\n- 给出当前进展或具体结果：观察到 — pushed\n- 说明下一步动作与时间点：观察到 — before 4 PM SGT",
      }),
    },
  );
  assert.equal(resLater.outcome, "completed");
});

test("a local-runner failure is handed to the cloud immediately despite the runner backoff", async () => {
  reset();
  const recId = "rec-runner-fallback";
  const { taskId, jobId } = seedTask({
    userId: "user-a",
    kind: "speaking",
    recordingId: recId,
    state: "retry_wait",
    attempts: 1,
    lastError: "ipa_notation_outside_tier_section",
    claimedBy: "runner",
    nextAt: NOW + 300_000,
    createdAt: NOW - 60_000,
  });
  const bucket = makeBucket({
    ["workplace/user-a/" + recId]: new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0x9f, 0x42, 0x86, 0x81, 0x01, 0x42, 0xf7, 0x81]),
  });
  const res = await processWorkplaceQueueMessage(
    { DB: d1, BUCKET: bucket, BANDROOM_EXECUTOR: "hybrid" },
    { taskId, userId: "user-a" },
    {
      now: () => NOW,
      transcribe: async () => ({ text: "I pushed the payment retry patch and will monitor staging before 4 PM SGT." }),
      completeLlm: async () => ({
        attempt: jobId,
        evidence: `"I pushed the payment retry patch" (${recId})`,
        feedback: "（一）评估\n- 给出当前进展或具体结果：观察到 — pushed\n- 说明下一步动作与时间点：观察到 — before 4 PM SGT",
      }),
    },
  );
  assert.equal(res.outcome, "completed", JSON.stringify(res));
  const row = sql.prepare("SELECT state, claimed_by, attempts FROM review_tasks WHERE id=?").get(taskId);
  assert.equal(row.state, "completed");
  assert.equal(row.claimed_by, "cloud-executor");
  assert.equal(row.attempts, 2, "the takeover is a new fence/attempt");
});

test("queue deliveries in a backoff or live lease are re-delivered at the due time, not dropped", async () => {
  reset();
  const queued = seedTask({
    userId: "user-a", state: "retry_wait", attempts: 1,
    lastError: "model_unavailable", claimedBy: "cloud-executor",
    nextAt: NOW + 120_000,
  });
  const retries = [];
  await processWorkplaceQueueBatch(
    { messages: [{ body: { taskId: queued.taskId, userId: "user-a" }, retry: opts => retries.push(opts), ack: () => {} }] },
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { now: () => NOW },
  );
  assert.deepEqual(retries, [{ delaySeconds: 121 }]);
  const untouched = sql.prepare("SELECT state, attempts FROM review_tasks WHERE id=?").get(queued.taskId);
  assert.equal(untouched.state, "retry_wait");
  assert.equal(untouched.attempts, 1);

  reset();
  const leased = seedTask({
    userId: "user-a", state: "running", attempts: 1,
    claimedBy: "runner", leaseUntil: NOW + 90_000, nextAt: NOW - 10_000,
  });
  const leasedRetries = [];
  await processWorkplaceQueueBatch(
    { messages: [{ body: { taskId: leased.taskId, userId: "user-a" }, retry: opts => leasedRetries.push(opts), ack: () => {} }] },
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { now: () => NOW },
  );
  assert.deepEqual(leasedRetries, [{ delaySeconds: 91 }]);
  assert.equal(sql.prepare("SELECT state FROM review_tasks WHERE id=?").get(leased.taskId).state, "running");
});

test("circuit breaker opens after 5 consecutive failures and resets after 60s; ¥20 daily cap enforces stop", async () => {
  reset();
  for (let i = 0; i < 5; i++) {
    await recordCircuitFailure(d1, "model_unavailable", "dashscope", NOW + i);
  }
  assert.equal(await allowCloudModelCall(d1, "dashscope", NOW + 10_000), false);
  assert.equal(await allowCloudModelCall(d1, "dashscope", NOW + 65_000), true);

  // Seed ¥20 spent for today -> next cloud call must reject with daily_budget_exceeded.
  sql.prepare("INSERT INTO user_cost_ledger (user_id, utc_day, spent_micro_cny, paused, updated_at) VALUES (?,?,?,?,?)")
    .run("u1", DAY, DAILY_BUDGET_CAP_MICRO_CNY, 0, NOW);
  const { taskId } = seedTask({ userId: "u1", kind: "text" });
  const capped = await processWorkplaceQueueMessage(
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { taskId, userId: "u1" },
    { now: () => NOW + 70_000 },
  );
  assert.equal(capped.outcome, "failed_retryable");
  assert.equal(capped.code, "daily_budget_exceeded");
});

test("same-fence invocation guard avoids double-charging cost_ledger", async () => {
  reset();
  const { taskId, jobId } = seedTask({ userId: "u1", kind: "text" });
  // Simulate a prior invocation recorded on fence=1 (which claimTaskById increments 0 -> 1).
  await recordCloudModelInvocation(d1, "u1", taskId, 1, NOW - 100);
  const res = await processWorkplaceQueueMessage(
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { taskId, userId: "u1" },
    {
      now: () => NOW,
      completeLlm: async () => ({
        attempt: jobId,
        evidence: `"I pushed the payment retry patch"`,
        feedback: "（一）评估\n- 给出当前进展或具体结果：观察到 — pushed\n- 说明下一步动作与时间点：观察到 — 4 PM",
      }),
    },
  );
  assert.equal(res.outcome, "completed");
  const ledger = sql.prepare("SELECT spent_micro_cny FROM user_cost_ledger WHERE user_id=? AND utc_day=?").get("u1", DAY);
  assert.equal(ledger, undefined);
});

test("honesty violation or missing verbatim criteria triggers retryable failure and refunds cost", async () => {
  reset();
  const { taskId, jobId } = seedTask({ userId: "u1", kind: "text" });
  const res = await processWorkplaceQueueMessage(
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { taskId, userId: "u1" },
    {
      now: () => NOW,
      completeLlm: async () => ({
        attempt: jobId,
        evidence: `"I pushed the payment retry patch"`,
        feedback: "Band 7.5 overall. 给出当前进展或具体结果：观察到。",
      }),
    },
  );
  assert.equal(res.outcome, "failed_retryable");
  assert.equal(res.code, "workplace_band_mapping");
  const ledger = sql.prepare("SELECT spent_micro_cny, paused FROM user_cost_ledger WHERE user_id=? AND utc_day=?").get("u1", DAY);
  assert.equal(ledger.spent_micro_cny, 0);
  assert.equal(ledger.paused, 0);

  // Missing criterion check
  const task2 = seedTask({ userId: "u1", kind: "text" });
  const res2 = await processWorkplaceQueueMessage(
    { DB: d1, BANDROOM_EXECUTOR: "cloud" },
    { taskId: task2.taskId, userId: "u1" },
    {
      now: () => NOW,
      completeLlm: async () => ({
        attempt: task2.jobId,
        evidence: `"I pushed the payment retry patch"`,
        feedback: "给出当前进展或具体结果：观察到。但是省略了第二条。",
      }),
    },
  );
  assert.equal(res2.outcome, "failed_retryable");
  assert.equal(res2.code, "workplace_criteria_unaddressed");
});
