// V3 E3: per-user IELTS goals API & dual-track weekly study minutes tests.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
globalThis.__goalsUser = {
  userId: "user-g1",
  role: "learner",
  email: "goals@example.test",
  iss: "https://idp.test",
  sub: "sub-g1",
  authMethod: "access",
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env={};");
    if (specifier === "@/db") {
      return mock("export function getTenantDb(){return globalThis.__goalsDb};export function drizzleFromBinding(){return globalThis.__goalsDb}");
    }
    if (specifier === "@/lib/route-guard") {
      return mock(`
        export async function requireUserScope() {
          if (!globalThis.__goalsUser) return new Response(JSON.stringify({ error: "sign_in_required" }), { status: 401 });
          return { user: globalThis.__goalsUser };
        }
      `);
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
    async raw() { return sql.prepare(query).all(...args).map(row => Object.values(row)); },
    async run() { sql.prepare(query).run(...args); return { meta: { changes: Number(sql.prepare("SELECT changes() AS n").get().n) } }; },
  };
}
const schema = await import("../db/schema.ts");
globalThis.__goalsDb = drizzle({ prepare: query => statement(query) }, { schema });

const { GET, PUT } = await import("../app/api/goals/route.ts");

test("GET /api/goals falls back to app/goals.ts defaults and computes dual-track weekly minutes", async () => {
  const now = Date.now();
  // 1 speaking IELTS task (3m) + 1 writing IELTS task (10m) + 1 speaking workplace task (3m) within 7d
  sql.prepare(`INSERT INTO review_tasks (id, review_job_id, user_id, kind, context_kind, attempt_id, day, attempt_revision, state, next_at, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run("t1", "j1", "user-g1", "speaking", "ielts", "a1", 12, 1, "completed", now, now - 1000, now);
  sql.prepare(`INSERT INTO review_tasks (id, review_job_id, user_id, kind, context_kind, attempt_id, day, attempt_revision, state, next_at, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run("t2", "j2", "user-g1", "text", "ielts", "a2", 12, 1, "completed", now, now - 1000, now);
  sql.prepare(`INSERT INTO review_tasks (id, review_job_id, user_id, kind, context_kind, attempt_id, day, attempt_revision, state, next_at, created_at, updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`).run("t3", "j3", "user-g1", "speaking", "workplace", "a3", 0, 1, "completed", now, now - 1000, now);

  const res = await GET();
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual([body.goals.listening, body.goals.reading, body.goals.writing, body.goals.speaking, body.goals.overall], [8.5, 9, 8.5, 7.5, 8.5]);
  assert.equal(body.weeklyMinutes.ieltsMinutes, 13);
  assert.equal(body.weeklyMinutes.workplaceMinutes, 3);
  assert.equal(body.weeklyMinutes.totalMinutes, 16);
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM learner_goals").get().n, 0);
});

test("PUT /api/goals validates 0.5-step bands and persists per-user IELTS goals", async () => {
  const bad = await PUT(new Request("https://app.test/api/goals", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "user-g1", Origin: "https://app.test" },
    body: JSON.stringify({ listening: 7.3 }),
  }));
  assert.equal(bad.status, 400);

  const ok = await PUT(new Request("https://app.test/api/goals", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "user-g1", Origin: "https://app.test" },
    body: JSON.stringify({ exam: "General Training", speaking: 8.0, overall: 8.0, targetDate: "2027-03-15" }),
  }));
  assert.equal(ok.status, 200);
  const b = await ok.json();
  assert.equal(b.goals.exam, "General Training");
  assert.equal(b.goals.speaking, 8.0);
  assert.equal(b.goals.overall, 8.0);
  assert.equal(b.goals.listening, 8.5);
  assert.equal(b.goals.targetDate, "2027-03-15");
});
