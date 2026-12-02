// V3 D1: workplace_profile persistence, Decision 9 speed limits (no 0.8x),
// nullable zh_mode default mapping, and API route auth/CSRF/account checks.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
globalThis.__profileUser = {
  userId: "user-p1",
  role: "learner",
  email: "learner@example.test",
  iss: "https://idp.test",
  sub: "sub-1",
  authMethod: "access",
};
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env={};");
    if (specifier === "@/db") {
      return mock("export function getTenantDb(){return globalThis.__profileDb};export function drizzleFromBinding(){return globalThis.__profileDb}");
    }
    if (specifier === "@/lib/route-guard") {
      return mock(`
        export async function requireUserScope() {
          if (!globalThis.__profileUser) return new Response(JSON.stringify({ error: "sign_in_required" }), { status: 401 });
          return { user: globalThis.__profileUser };
        }
      `);
    }
    if (specifier === "@/lib/workplace/entitlement") {
      return mock("export async function requireWorkplace(){return null;}");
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
globalThis.__profileDb = drizzle({ prepare: query => statement(query) }, { schema });

const { GET, PUT } = await import("../app/api/workplace/profile/route.ts");
const { zhModeToSubtitleMode, subtitleModeToZhMode } = await import("../lib/workplace/profile.ts");

test("GET /api/workplace/profile returns defaults with zhMode=null without inserting a row", async () => {
  const res = await GET();
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.profile.zhMode, null);
  assert.equal(body.profile.playbackRate, 1);
  assert.equal(zhModeToSubtitleMode(body.profile.zhMode), "en");
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM workplace_profile").get().n, 0);
});

test("PUT /api/workplace/profile enforces X-Bandroom-Account, rejects 0.8x playbackRate, and merges partial updates", async () => {
  const stale = await PUT(new Request("https://app.test/api/workplace/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "wrong", Origin: "https://app.test" },
    body: JSON.stringify({ roleLens: "backend" }),
  }));
  assert.equal(stale.status, 428);

  const badRate = await PUT(new Request("https://app.test/api/workplace/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "user-p1", Origin: "https://app.test" },
    body: JSON.stringify({ playbackRate: 0.8 }),
  }));
  assert.equal(badRate.status, 400);

  const ok1 = await PUT(new Request("https://app.test/api/workplace/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "user-p1", Origin: "https://app.test" },
    body: JSON.stringify({ roleLens: "engineering-manager", startLevel: "starter", weeklyMinutes: 60, onboardedAt: 1700000 }),
  }));
  assert.equal(ok1.status, 200);
  const b1 = await ok1.json();
  assert.equal(b1.profile.zhMode, null);
  assert.equal(b1.profile.roleLens, "engineering-manager");

  const ok2 = await PUT(new Request("https://app.test/api/workplace/profile", {
    method: "PUT",
    headers: { "Content-Type": "application/json", "X-Bandroom-Account": "user-p1", Origin: "https://app.test" },
    body: JSON.stringify({ zhMode: subtitleModeToZhMode("both"), playbackRate: 0.85 }),
  }));
  assert.equal(ok2.status, 200);
  const b2 = await ok2.json();
  assert.equal(b2.profile.roleLens, "engineering-manager");
  assert.equal(b2.profile.zhMode, "all");
  assert.equal(b2.profile.playbackRate, 0.85);
});
