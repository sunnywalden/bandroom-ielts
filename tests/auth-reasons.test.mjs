// V3 A2/A3: identity reason matrix against a real in-memory D1 schema, plus
// allowlist provisioning state-machine tests. No network: JWKS and tokens are
// generated locally with WebCrypto.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env=globalThis.__authEnv??{}");
    if (specifier === "next/headers") return mock("export async function headers(){return new Headers(globalThis.__authHeaders??{})}");
    if (specifier === "@/db") return { url: new URL("../db/index.ts", import.meta.url).href, shortCircuit: true };
    if (specifier.startsWith("@/")) return { url: new URL("../" + specifier.slice(2) + ".ts", import.meta.url).href, shortCircuit: true };
    if (/^\.{1,2}\//.test(specifier) && !/\.[a-z]+$/i.test(specifier)) return next(specifier + ".ts", context);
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
    async run() { sql.prepare(query).run(...args); return { meta: { changes: Number(sql.prepare("SELECT changes() AS n").get().n) } }; },
  };
}
const db = {
  prepare: query => statement(query),
  async batch(statements) {
    sql.exec("BEGIN");
    try { const out = []; for (const s of statements) out.push(await s.run()); sql.exec("COMMIT"); return out; }
    catch (error) { sql.exec("ROLLBACK"); throw error; }
  },
};

const { resolveAuthDetailed } = await import("../lib/auth-adapter.ts");

const NOW = 1_800_000_000_000;
const NOW_SECONDS = Math.floor(NOW / 1000);
const encoder = new TextEncoder();
const b64url = value => Buffer.from(value).toString("base64url");

async function makeKey(kid) {
  const pair = await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true, ["sign", "verify"],
  );
  const jwk = await crypto.subtle.exportKey("jwk", pair.publicKey);
  return { pair, jwk: { ...jwk, kid, alg: "RS256", use: "sig" } };
}
async function signToken(key, kid, claims) {
  const head = b64url(encoder.encode(JSON.stringify({ alg: "RS256", kid, typ: "JWT" })));
  const body = b64url(encoder.encode(JSON.stringify(claims)));
  const input = `${head}.${body}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key.pair.privateKey, encoder.encode(input));
  return `${input}.${b64url(new Uint8Array(signature))}`;
}

const key = await makeKey("kid-a");
const jwks = async () => new Response(JSON.stringify({ keys: [key.jwk] }), { status: 200 });

function baseEnv(team = "v3-team") {
  return {
    CF_ACCESS_TEAM_DOMAIN: `${team}.cloudflareaccess.com`,
    CF_ACCESS_APP_AUD: "aud-v3",
    BANDROOM_OWNER_EMAIL: "owner@example.com",
    BANDROOM_OWNER_USER_ID: "owner-uid",
    DB: db,
  };
}
function claimsFor(env, overrides = {}) {
  return {
    iss: `https://${env.CF_ACCESS_TEAM_DOMAIN}`,
    aud: env.CF_ACCESS_APP_AUD,
    exp: NOW_SECONDS + 600,
    nbf: NOW_SECONDS - 10,
    email: "owner@example.com",
    sub: "subject-1",
    ...overrides,
  };
}
const headersFor = token => new Headers({ "cf-access-jwt-assertion": token });

async function resolve(claims, env = baseEnv(), fetcher = jwks) {
  const token = await signToken(key, "kid-a", claims);
  return resolveAuthDetailed(headersFor(token), env, { now: NOW, fetcher, production: false });
}

function userRow(iss, sub) {
  return sql.prepare("SELECT user_id, role, status, consent_version FROM users WHERE idp_iss=? AND idp_sub=?").get(iss, sub);
}
function insertAllowlist(email, options = {}) {
  sql.prepare("INSERT INTO access_allowlist (email_normalized, role, features_json, note, created_by, created_at, expires_at) VALUES (?,?,?,?,?,?,?)")
    .run(email.toLowerCase(), options.role ?? "learner", '["workplace"]', null, "owner-uid", NOW, options.expiresAt ?? null);
}

test("no assertion → no_assertion; malformed signature → jwt_invalid", async () => {
  const missing = await resolveAuthDetailed(new Headers(), baseEnv(), { production: false });
  assert.equal(missing.reason, "no_assertion");

  const header = b64url(encoder.encode(JSON.stringify({ alg: "RS256", kid: "kid-a", typ: "JWT" })));
  const body = b64url(encoder.encode(JSON.stringify(claimsFor(baseEnv()))));
  const bad = await resolveAuthDetailed(headersFor(`${header}.${body}.AAAA`), baseEnv(), {
    now: NOW, fetcher: jwks, production: false,
  });
  assert.equal(bad.reason, "jwt_invalid");
});

test("missing config and JWKS failure map to 503 reasons", async () => {
  const env = baseEnv();
  const misconfigured = await resolveAuthDetailed(headersFor("a.b.c"), { ...env, CF_ACCESS_APP_AUD: undefined }, { production: false });
  assert.equal(misconfigured.reason, "misconfigured");

  // Unique team domain avoids the module-level JWKS cache from other tests.
  const downEnv = baseEnv("jwks-down-team");
  const token = await signToken(key, "kid-a", claimsFor(downEnv));
  const jwksDown = await resolveAuthDetailed(headersFor(token), downEnv, {
    now: NOW, production: false, fetcher: async () => { throw new Error("offline"); },
  });
  assert.equal(jwksDown.reason, "jwks_unavailable");
});

test("owner email with no owner user id is misconfigured", async () => {
  const env = { ...baseEnv(), BANDROOM_OWNER_USER_ID: undefined };
  const resolution = await resolve(claimsFor(env), env);
  assert.equal(resolution.reason, "misconfigured");
});

test("unlisted email is not_allowed; allowed domain starts pending_approval", async () => {
  const denied = await resolve(claimsFor(baseEnv(), { email: "stranger@evil.example", sub: "sub-stranger" }));
  assert.equal(denied.reason, "not_allowed");
  assert.equal(userRow("https://v3-team.cloudflareaccess.com", "sub-stranger"), undefined);

  const pending = await resolve(
    claimsFor({ ...baseEnv(), BANDROOM_ALLOWED_EMAIL_DOMAINS: "gmail.com" }, { email: "learner@gmail.com", sub: "sub-pending" }),
    { ...baseEnv(), BANDROOM_ALLOWED_EMAIL_DOMAINS: "gmail.com" },
  );
  assert.equal(pending.reason, "pending_approval");
  assert.equal(userRow("https://v3-team.cloudflareaccess.com", "sub-pending")?.status, "pending");
});

test("suspended row is suspended even when the email is allowlisted", async () => {
  insertAllowlist("suspended@example.com");
  sql.prepare("INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,role,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)")
    .run("u-susp", "https://v3-team.cloudflareaccess.com", "sub-susp", "suspended@example.com", "learner", "suspended", NOW, NOW);
  const resolution = await resolve(
    claimsFor(baseEnv(), { email: "suspended@example.com", sub: "sub-susp" }),
    { ...baseEnv(), BANDROOM_ALLOWLIST_PROVISION: "1" },
  );
  assert.equal(resolution.reason, "suspended");
  assert.equal(userRow("https://v3-team.cloudflareaccess.com", "sub-susp")?.status, "suspended");
});

test("allowlist new email provisions active + workplace only, no consent", async () => {
  insertAllowlist("new@example.com");
  const env = { ...baseEnv(), BANDROOM_ALLOWLIST_PROVISION: "1" };
  const resolution = await resolve(claimsFor(env, { email: "new@example.com", sub: "sub-new" }), env);
  assert.equal(resolution.reason, "ok");
  assert.equal(resolution.context.scope, "learner");
  const row = userRow("https://v3-team.cloudflareaccess.com", "sub-new");
  assert.equal(row.status, "active");
  assert.equal(row.consent_version, null, "provisioning must not write consent");
  const grants = sql.prepare("SELECT feature FROM user_entitlements WHERE user_id=?").all(row.user_id).map(r => r.feature);
  assert.deepEqual(grants, ["workplace"], "only workplace is granted");
  const audit = sql.prepare("SELECT action FROM admin_audit WHERE target_user_id=?").all(row.user_id).map(r => r.action);
  assert.ok(audit.includes("allowlist_provision"));
});

test("allowlist promotes pending and grants workplace", async () => {
  sql.prepare("INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,role,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)")
    .run("u-pend", "https://v3-team.cloudflareaccess.com", "sub-pend", "promote@example.com", "learner", "pending", NOW, NOW);
  insertAllowlist("promote@example.com");
  const env = { ...baseEnv(), BANDROOM_ALLOWLIST_PROVISION: "1" };
  const resolution = await resolve(claimsFor(env, { email: "promote@example.com", sub: "sub-pend" }), env);
  assert.equal(resolution.reason, "ok");
  assert.equal(userRow("https://v3-team.cloudflareaccess.com", "sub-pend")?.status, "active");
  assert.ok(sql.prepare("SELECT 1 AS ok FROM user_entitlements WHERE user_id=? AND feature='workplace'").get("u-pend"));
});

test("expired allowlist does not promote pending", async () => {
  sql.prepare("INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,role,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)")
    .run("u-exp", "https://v3-team.cloudflareaccess.com", "sub-exp", "expired@example.com", "learner", "pending", NOW, NOW);
  insertAllowlist("expired@example.com", { expiresAt: Date.now() - 1 });
  const env = { ...baseEnv(), BANDROOM_ALLOWLIST_PROVISION: "1" };
  const resolution = await resolve(claimsFor(env, { email: "expired@example.com", sub: "sub-exp" }), env);
  assert.equal(resolution.reason, "pending_approval");
  assert.equal(userRow("https://v3-team.cloudflareaccess.com", "sub-exp")?.status, "pending");
});

test("same email with a different (iss, sub) is identity_conflict and writes nothing", async () => {
  insertAllowlist("conflict@example.com");
  const env = { ...baseEnv(), BANDROOM_ALLOWLIST_PROVISION: "1" };
  const first = await resolve(claimsFor(env, { email: "conflict@example.com", sub: "sub-a" }), env);
  assert.equal(first.reason, "ok");
  const before = sql.prepare("SELECT COUNT(*) AS n FROM users").get().n;
  const second = await resolve(claimsFor(env, { email: "conflict@example.com", sub: "sub-b" }), env);
  assert.equal(second.reason, "identity_conflict");
  assert.equal(sql.prepare("SELECT COUNT(*) AS n FROM users").get().n, before, "no new tenant row");
});

test("DB failure is backend_unavailable", async () => {
  const failing = { prepare() { throw new Error("d1_down"); } };
  const env = { ...baseEnv(), DB: failing };
  const resolution = await resolve(claimsFor(env, { email: "db@example.com", sub: "sub-db" }), env);
  assert.equal(resolution.reason, "backend_unavailable");
});

test("auth logging writes reason + peppered HMAC prefix, never the email", async () => {
  const warnings = [];
  const original = console.warn;
  console.warn = value => warnings.push(String(value));
  try {
    const env = { ...baseEnv(), BANDROOM_AUTH_REASON: "1", BANDROOM_LOG_PEPPER: "pepper-value" };
    await resolve(claimsFor(env, { email: "logged@example.com", sub: "sub-logged" }), env);
    await resolveAuthDetailed(new Headers(), env, { production: false });
  } finally {
    console.warn = original;
  }
  assert.equal(warnings.length, 2);
  assert.ok(warnings.every(line => JSON.parse(line).event === "auth_resolution"));
  assert.ok(warnings[0].includes("not_allowed") || warnings[0].includes("identity_conflict") || warnings[0].includes("pending_approval"));
  for (const line of warnings) {
    assert.ok(!line.includes("logged@example.com"), "no plaintext email");
    assert.ok(!line.includes("owner@example.com"), "no plaintext email");
  }
  const parsed = JSON.parse(warnings[0]);
  assert.match(parsed.emailHmacPrefix, /^[0-9a-f]{8}$/, "peppered prefix only");
});
