// V3 A3: allowlist CRUD, audit, owner-only admin rows, and approveUser
// granting only the workplace entitlement. In-memory D1 + Drizzle.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { drizzle } from "drizzle-orm/d1";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
globalThis.__adminAuth = { auth: { user: { userId: "actor-admin", displayName: "A", email: "", fullName: null }, scope: "admin", identityType: "access-jwt" }, scope: "admin" };
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env={}");
    if (specifier === "@/db") return mock("export function getDb(){return globalThis.__adminDb};export function getTenantDb(){return globalThis.__adminDb};export function drizzleFromBinding(){return globalThis.__adminDb}");
    if (specifier === "@/lib/route-guard") return mock(
      "export async function requireAdminScope(){return globalThis.__adminAuth.auth} "
      + "export async function currentAuthContext(){return globalThis.__adminAuth.auth} "
      + "export async function requireUserScope(){return globalThis.__adminAuth.auth}",
    );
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
const d1 = { prepare: query => statement(query), async batch(rows) { const out = []; for (const row of rows) out.push(await row.run()); return out; } };
const schema = await import("../db/schema.ts");
globalThis.__adminDb = drizzle(d1, { schema });
globalThis.__adminD1 = d1;

const { listAllowlist, upsertAllowlist, removeAllowlist, normalizeAllowlistEmail } = await import("../lib/access-allowlist.ts");
const { approveUser } = await import("../lib/admin.ts");
const { hasEntitlement } = await import("../lib/entitlement.ts");

const db = globalThis.__adminDb;

test("allowlist normalizes email and is idempotent; audit rows are written", async () => {
  assert.equal(normalizeAllowlistEmail("  UserB@Example.COM "), "userb@example.com");
  const first = await upsertAllowlist(db, "actor-admin", { email: "UserB@Example.COM", role: "learner" });
  assert.equal(first.created, true);
  const second = await upsertAllowlist(db, "actor-admin", { email: "userb@example.com", role: "learner", note: "第二使用者" });
  assert.equal(second.created, false);
  assert.equal((await listAllowlist(db)).length, 1);
  const actions = sql.prepare("SELECT action FROM admin_audit ORDER BY id").all().map(r => r.action);
  assert.ok(actions.includes("allowlist_add"));
  assert.ok(actions.includes("allowlist_update"));
});

test("remove deletes the row and audits it", async () => {
  const removed = await removeAllowlist(db, "actor-admin", "userb@example.com");
  assert.deepEqual(removed, { removed: true });
  assert.equal((await listAllowlist(db)).length, 0);
  assert.ok(sql.prepare("SELECT 1 AS ok FROM admin_audit WHERE action='allowlist_remove'").get());
});

test("approveUser activates a pending tenant and grants workplace only", async () => {
  sql.prepare("INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,role,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)")
    .run("u-approve", "iss", "sub", "pending@example.com", "learner", "pending", 1, 1);
  assert.deepEqual(await approveUser(db, "actor-owner", "u-approve"), { approved: true });
  assert.equal(sql.prepare("SELECT status FROM users WHERE user_id='u-approve'").get().status, "active");
  const grants = sql.prepare("SELECT feature FROM user_entitlements WHERE user_id='u-approve'").all().map(r => r.feature);
  assert.deepEqual(grants, ["workplace"]);
  assert.equal(await hasEntitlement(db, "u-approve", "detector_self_listen"), false);
});

test("admin API: CSRF origin rejected; admin role only owner; created_by from session", async () => {
  const { POST } = await import("../app/api/admin/allowlist/route.ts");
  const body = value => new Request("https://fixture.example/api/admin/allowlist", {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: "https://evil.example" },
    body: JSON.stringify(value),
  });
  const csrf = await POST(body({ action: "add", email: "x@example.com" }));
  assert.equal(csrf.status, 403);
  assert.deepEqual(await csrf.json(), { error: "invalid_origin" });

  const request = value => new Request("https://fixture.example/api/admin/allowlist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
  // Admin scope cannot mint another admin.
  const promoted = await POST(request({ action: "add", email: "admin@example.com", role: "admin" }));
  assert.equal(promoted.status, 403);
  assert.deepEqual(await promoted.json(), { error: "owner_scope_required" });

  globalThis.__adminAuth = { auth: { user: { userId: "actor-owner", displayName: "O", email: "", fullName: null }, scope: "owner", identityType: "access-jwt" }, scope: "owner" };
  // A forged createdBy field is rejected outright (strict body schema).
  const forged = await POST(request({ action: "add", email: "admin@example.com", role: "admin", createdBy: "forged" }));
  assert.equal(forged.status, 400);
  const added = await POST(request({ action: "add", email: "admin@example.com", role: "admin" }));
  assert.equal(added.status, 200);
  const row = sql.prepare("SELECT role, created_by FROM access_allowlist WHERE email_normalized='admin@example.com'").get();
  assert.equal(row.role, "admin");
  assert.equal(row.created_by, "actor-owner", "created_by comes from the session, never the body");
});
