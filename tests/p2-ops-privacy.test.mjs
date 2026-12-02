// V3 P2 ops, privacy, progression & mobile verification suite (F2, F3, G2, G3).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, mkdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { DatabaseSync } from "node:sqlite";
import { registerHooks } from "node:module";
import { drizzle } from "drizzle-orm/d1";
import { JSDOM } from "jsdom";

const root = new URL("../", import.meta.url);
globalThis.__p2Env = {
  BANDROOM_CONSENT_GATE: "on",
  BANDROOM_CONSENT_VERSION: "voice-processing-v2",
};
globalThis.__p2User = { userId: "p2-learner", role: "learner", email: "p2@example.test", iss: "https://idp.test", sub: "sub-p2", authMethod: "access" };

registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") {
      return { url: "data:text/javascript,export const env=globalThis.__p2Env", shortCircuit: true };
    }
    if (specifier === "@/db") {
      return { url: "data:text/javascript,export function getDb(){return globalThis.__p2Db};export function getTenantDb(){return globalThis.__p2Db};export function drizzleFromBinding(){return globalThis.__p2Db}", shortCircuit: true };
    }
    if (specifier === "@/lib/route-guard") {
      return {
        url: "data:text/javascript," + encodeURIComponent(`
          export async function requireUserScope() { return { user: globalThis.__p2User }; }
        `),
        shortCircuit: true,
      };
    }
    if (specifier.startsWith("@/")) {
      return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !/\.[a-z]+$/i.test(specifier) && context.parentURL?.endsWith(".ts")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const {
  SPACED_INTERVAL_DAYS,
  isPhraseDue,
  nextPhraseReviewFields,
  computeRoleProgressionPath,
  computeWeeklyMinutesPlan,
} = await import("../app/workplace/workplace-types.ts");
const {
  CONSENT_VERSION_V1,
  CONSENT_VERSION_V2,
  CONSENT_DISCLOSURE_V2,
} = await import("../lib/consent-notice.ts");
const { evaluateLatencySlo, TEXT_P95_SLO_SECONDS, SPOKEN_P95_SLO_SECONDS } = await import("../scripts/review-latency-report.mjs");
const { json } = await import("../app/api/shared.ts");

test("F3: spaced repetition intervals (1/3/7/14d), role progression path, and weekly minutes plan", () => {
  assert.deepEqual([...SPACED_INTERVAL_DAYS], [1, 3, 7, 14]);
  const baseMs = Date.UTC(2026, 11, 1, 0, 0, 0);

  // Saved > 24h ago with no dueAt is due
  assert.equal(isPhraseDue({ savedAt: "2026-11-29T00:00:00.000Z" }, baseMs), true);
  // Saved 2h ago is not yet due
  assert.equal(isPhraseDue({ savedAt: "2026-11-30T22:00:00.000Z" }, baseMs), false);

  const s0 = nextPhraseReviewFields(undefined, baseMs);
  assert.equal(s0.reviewStep, 0);
  assert.equal(s0.dueAt, new Date(baseMs + 1 * 86_400_000).toISOString());

  const s1 = nextPhraseReviewFields(s0.reviewStep, baseMs);
  assert.equal(s1.reviewStep, 1);
  assert.equal(s1.dueAt, new Date(baseMs + 3 * 86_400_000).toISOString());

  const s2 = nextPhraseReviewFields(s1.reviewStep, baseMs);
  assert.equal(s2.reviewStep, 2);
  assert.equal(s2.dueAt, new Date(baseMs + 7 * 86_400_000).toISOString());

  const s3 = nextPhraseReviewFields(s2.reviewStep, baseMs);
  const s4 = nextPhraseReviewFields(s3.reviewStep, baseMs);
  assert.equal(s3.reviewStep, 3);
  assert.equal(s4.reviewStep, 3, "caps at 14-day max step");

  const scenarios = [
    { id: "a", roleLens: "backend", surface: "standup", level: "starter", estMinutes: 4 },
    { id: "b", roleLens: "backend", surface: "pr-review", level: "foundation", estMinutes: 6 },
    { id: "c", roleLens: "backend", surface: "incident", level: "foundation", estMinutes: 8 },
    { id: "d", roleLens: "backend", surface: "design-critique", level: "working", estMinutes: 10 },
  ];
  const path = computeRoleProgressionPath(scenarios, "backend", new Set(["a", "b"]));
  assert.deepEqual(path.map(x => [x.level, x.status]), [
    ["starter", "已完成"],
    ["foundation", "进行中"],
    ["working", "建议下一步"],
  ]);

  const plan = computeWeeklyMinutesPlan(12, scenarios, new Set(["a"]), "backend", "foundation");
  assert.equal(plan.targetMinutes, 12);
  assert.ok(plan.plannedMinutes <= 18);
  assert.ok(plan.items.length >= 1);
});

test("F2: PWA manifest, Apple WebApp metadata, mobile single-column & 44px touch rules exist", () => {
  const manifest = JSON.parse(readFileSync("public/manifest.json", "utf8"));
  assert.equal(manifest.display, "standalone");
  assert.equal(manifest.start_url, "/workplace");
  assert.ok(Array.isArray(manifest.icons) && manifest.icons.some(i => i.sizes === "192x192") && manifest.icons.some(i => i.sizes === "512x512"));

  const layout = readFileSync("app/layout.tsx", "utf8");
  assert.ok(layout.includes("/manifest.json"), "layout wires PWA manifest");
  assert.ok(layout.includes("appleWebApp"), "layout declares Apple WebApp config");

  const css = readFileSync("app/workplace/workplace.css", "utf8");
  assert.ok(css.includes("@media(max-width:680px)"), "responsive mobile breakpoint present");
  assert.ok(css.includes("min-height:44px") || css.includes("min-height: 44px"), "44px touch targets enforced");
  assert.ok(css.includes("sticky-recorder-bar"), "sticky recorder bar styled for mobile");
  assert.ok(css.includes("overflow-x:hidden"), "horizontal overflow guarded on 360px screens");
});

test("G2: Consent v2 disclosure + API consent upgrade & withdrawal flow", async () => {
  assert.equal(CONSENT_VERSION_V1, "voice-processing-v1");
  assert.equal(CONSENT_VERSION_V2, "voice-processing-v2");
  assert.equal(CONSENT_DISCLOSURE_V2.retentionDays, 90);
  const spNames = CONSENT_DISCLOSURE_V2.subprocessors.map(s => s.name).join(" ");
  assert.ok(spNames.includes("Cloudflare Workers") && spNames.includes("Workers AI") && spNames.includes("DashScope"));
  assert.ok(CONSENT_DISCLOSURE_V2.adminBreakGlassRule.includes("Break-Glass"));

  const schema = await import("../db/schema.ts");
  const sql = new DatabaseSync(":memory:");
  for (const name of readdirSync("drizzle").filter(f => f.endsWith(".sql")).sort()) {
    sql.exec(readFileSync("drizzle/" + name, "utf8"));
  }
  const stmt = (q, args = []) => ({
    bind: (...v) => stmt(q, [...args, ...v]),
    async first() { return sql.prepare(q).get(...args) ?? null; },
    async all() { return { results: sql.prepare(q).all(...args) }; },
    async raw() { return sql.prepare(q).all(...args).map(r => Object.values(r)); },
    async run() { const r = sql.prepare(q).run(...args); return { success: true, meta: { changes: Number(r.changes) } }; },
    async _exec() {
      if (/^\s*(select|with|pragma)/i.test(q)) return { success: true, meta: { changes: 0 }, results: sql.prepare(q).all(...args) };
      const r = sql.prepare(q).run(...args);
      return { success: true, meta: { changes: Number(r.changes) }, results: [] };
    },
  });
  const db = drizzle({
    prepare: q => stmt(q),
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(await s._exec());
      return out;
    },
  }, { schema });
  globalThis.__p2Db = db;

  const now = Date.now();
  sql.prepare(`INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,display_name,role,status,consent_version,consent_at,revocation_epoch,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,0,?,?)`)
    .run("p2-learner", "https://idp.test", "sub-p2", "p2@example.test", "P2", "learner", "active", "voice-processing-v1", now - 10_000, now - 10_000, now - 10_000);

  const consentRoute = await import("../app/api/consent/route.ts");
  const getBefore = await (await consentRoute.GET()).json();
  assert.equal(getBefore.required, "voice-processing-v2");
  assert.equal(getBefore.valid, false, "v1 grant requires upgrade to v2");

  const grantRes = await consentRoute.POST(new Request("https://fixture.test/api/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "p2-learner" },
    body: JSON.stringify({ action: "grant", version: "voice-processing-v2" }),
  }));
  assert.equal(grantRes.status, 200);
  const getAfter = await (await consentRoute.GET()).json();
  assert.equal(getAfter.valid, true);
  assert.equal(getAfter.version, "voice-processing-v2");

  const withdrawRes = await consentRoute.POST(new Request("https://fixture.test/api/consent", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "p2-learner" },
    body: JSON.stringify({ action: "withdraw" }),
  }));
  assert.equal(withdrawRes.status, 200);
  const getWithdrawn = await (await consentRoute.GET()).json();
  assert.equal(getWithdrawn.valid, false);
});

test("G3: latency SLO evaluator, CLI --check-slo, X-Request-Id header, and read-only /admin fail-closed UI", async () => {
  assert.equal(TEXT_P95_SLO_SECONDS, 30);
  assert.equal(SPOKEN_P95_SLO_SECONDS, 90);
  const res = json({ ok: true }, 200);
  assert.ok(res.headers.get("X-Request-Id")?.length >= 8, "API json() sets X-Request-Id correlation header");

  const passRows = [
    { kind: "text", created: 0, claimed: 1000, ready: 12_000, rendered: 13_000 },
    { kind: "workplace", created: 0, claimed: 1000, ready: 45_000, rendered: 46_000 },
  ];
  assert.equal(evaluateLatencySlo(passRows, { minSamples: 1 }).ok, true);

  const failRows = [
    { kind: "text", created: 0, claimed: 1000, ready: 35_000, rendered: 36_000 },
    { kind: "speaking", created: 0, claimed: 1000, ready: 95_000, rendered: 96_000 },
  ];
  const failEval = evaluateLatencySlo(failRows, { minSamples: 1 });
  assert.equal(failEval.ok, false);
  assert.equal(failEval.violations.length, 2);

  mkdirSync(".sites-runtime/tests", { recursive: true });
  const rowsPath = ".sites-runtime/tests/slo-fail-rows.json";
  const fs = await import("node:fs");
  fs.writeFileSync(rowsPath, JSON.stringify(failRows));
  const cliFail = spawnSync(process.execPath, ["scripts/review-latency-report.mjs", "--input", rowsPath, "--min-samples", "1", "--check-slo"], { encoding: "utf8" });
  assert.equal(cliFail.status, 1, "--check-slo exits 1 when P95 exceeds threshold");

  // Mount /admin in jsdom via esbuild
  const require = createRequire(import.meta.url);
  const wrangler = createRequire(require.resolve("wrangler/package.json"));
  await wrangler("esbuild").build({
    entryPoints: ["app/admin/page.tsx"], bundle: true, platform: "node", format: "esm",
    outfile: ".sites-runtime/tests/admin-page.mjs", packages: "external", loader: { ".css": "empty" },
  });
  const dom = new JSDOM('<div id="admin-root"></div>', { url: "https://fixture.example/admin" });
  for (const k of ["window", "document", "HTMLElement", "Event", "MouseEvent"]) {
    Object.defineProperty(globalThis, k, { configurable: true, value: dom.window[k] });
  }
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  const { createElement, act } = await import("react");
  const { createRoot } = await import("react-dom/client");
  const { default: AdminOverviewPage } = await import("../.sites-runtime/tests/admin-page.mjs");

  const origFetch = globalThis.fetch;
  try {
    // Non-admin receives 403 -> fail-closed
    globalThis.fetch = async () => new Response(JSON.stringify({ error: "forbidden" }), { status: 403 });
    let rootEl = createRoot(document.getElementById("admin-root"));
    await act(async () => { rootEl.render(createElement(AdminOverviewPage)); });
    await act(async () => { await new Promise(r => setTimeout(r, 15)); });
    assert.ok(document.body.textContent.includes("仅管理员可查看系统运维总览"), "non-admin sees fail-closed denied banner");
    await act(async () => { rootEl.unmount(); });

    // Admin receives 200 -> renders read-only metrics/cost/queue/users/allowlist without write controls
    globalThis.fetch = async (url) => {
      const u = String(url);
      if (u.startsWith("/api/admin/metrics?alerts=1")) return new Response(JSON.stringify({ alerts: [{ userId: "u-slow", oldestQueuedAt: 1700000000000, ageMs: 950_000 }] }), { status: 200 });
      if (u.startsWith("/api/admin/metrics")) return new Response(JSON.stringify({ day: "2026-12-02", metrics: [{ userId: "u1", utcDay: "2026-12-02", queued: 2, completed: 5, failed: 0, blocked: 0, needsAttention: 0, costMicroCny: 250_000, audioBytes: 1024, oldestQueuedAt: null, lastActiveAt: null, updatedAt: 1700000000000 }] }), { status: 200 });
      if (u.startsWith("/api/admin/cost")) return new Response(JSON.stringify({ day: "2026-12-02", users: [{ userId: "u1", spentMicroCny: 250_000 }] }), { status: 200 });
      if (u.startsWith("/api/admin/queue")) return new Response(JSON.stringify({ queue: [{ userId: "u1", state: "queued", count: 2 }] }), { status: 200 });
      if (u.startsWith("/api/admin/users")) return new Response(JSON.stringify({ users: [{ userId: "u1", role: "learner", status: "active", createdAt: 1700000000000, updatedAt: 1700000000000, emailNormalized: "u***@example.test", consentVersion: "voice-processing-v2" }] }), { status: 200 });
      if (u.startsWith("/api/admin/allowlist")) return new Response(JSON.stringify({ entries: [{ emailNormalized: "allow@example.test", role: "learner", featuresJson: "{}", note: "cohort", createdBy: "owner", createdAt: 1700000000000, expiresAt: null }] }), { status: 200 });
      return new Response("{}", { status: 404 });
    };
    rootEl = createRoot(document.getElementById("admin-root"));
    await act(async () => { rootEl.render(createElement(AdminOverviewPage)); });
    await act(async () => { await new Promise(r => setTimeout(r, 20)); });
    const txt = document.body.textContent;
    assert.ok(txt.includes("¥0.2500"), "renders daily CNY spend");
    assert.ok(txt.includes("u-slow") && txt.includes("u1") && txt.includes("allow@example.test"), "renders alerts, queue, users, and allowlist");
    assert.ok(![...document.querySelectorAll("button")].some(b => /删除|审批|吊销|Allowlist|新增|Add/i.test(b.textContent)), "admin view has zero mutation buttons");
    await act(async () => { rootEl.unmount(); });
  } finally {
    globalThis.fetch = origFetch;
  }
});
