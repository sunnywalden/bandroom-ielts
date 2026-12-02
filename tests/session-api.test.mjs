// V3 A4: GET /api/session must expose a reason + masked identity only after
// authentication, and must never leak entitlements/counts to anonymous callers.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { readFileSync, readdirSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";

const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock(
      "export const env=new Proxy({},{get(_t,k){return (globalThis.__sessionEnv??{})[k]}});",
    );
    if (specifier === "next/headers") return mock("export async function headers(){return globalThis.__sessionHeaders}");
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
    async raw() { return sql.prepare(query).all(...args).map(row => Object.values(row)); },
    async run() { sql.prepare(query).run(...args); return { meta: { changes: Number(sql.prepare("SELECT changes() AS n").get().n) } }; },
  };
}
const d1 = {
  prepare: query => statement(query),
  async batch(statements) {
    sql.exec("BEGIN");
    try { const out = []; for (const s of statements) out.push(await s.run()); sql.exec("COMMIT"); return out; }
    catch (error) { sql.exec("ROLLBACK"); throw error; }
  },
};
globalThis.__sessionEnv = { DB: d1, BANDROOM_AUTH_REASON: "1" };
globalThis.__sessionHeaders = new Headers();

const NOW = 1_800_000_000_000;
// The session route resolves at the real clock (it does not accept an injected
// now), so claims must be valid around Date.now().
const NOW_SECONDS = Math.floor(Date.now() / 1000);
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
async function signToken(key, claims) {
  const head = b64url(encoder.encode(JSON.stringify({ alg: "RS256", kid: key.jwk.kid, typ: "JWT" })));
  const body = b64url(encoder.encode(JSON.stringify(claims)));
  const input = `${head}.${body}`;
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key.pair.privateKey, encoder.encode(input));
  return `${input}.${b64url(new Uint8Array(signature))}`;
}
const key = await makeKey("kid-session");
const realFetch = globalThis.fetch;

function envFor(team) {
  return {
    ...globalThis.__sessionEnv,
    CF_ACCESS_TEAM_DOMAIN: `${team}.cloudflareaccess.com`,
    CF_ACCESS_APP_AUD: "aud-session",
    BANDROOM_OWNER_EMAIL: "owner@example.com",
    BANDROOM_OWNER_USER_ID: "owner-uid",
  };
}
function claimsFor(env, overrides = {}) {
  return {
    iss: `https://${env.CF_ACCESS_TEAM_DOMAIN}`,
    aud: env.CF_ACCESS_APP_AUD,
    exp: NOW_SECONDS + 600,
    nbf: NOW_SECONDS - 10,
    email: "learner@example.com",
    sub: "sub-session",
    ...overrides,
  };
}
async function callSession(env, token) {
  globalThis.__sessionEnv = env;
  globalThis.__sessionHeaders = token ? new Headers({ "cf-access-jwt-assertion": token }) : new Headers();
  globalThis.fetch = async () => new Response(JSON.stringify({ keys: [key.jwk] }), { status: 200 });
  const { GET } = await import("../app/api/session/route.ts");
  return GET();
}

test("anonymous session returns state + reason only, never entitlements", async () => {
  const response = await callSession(envFor("anon-team"), null);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Cache-Control"), "private, no-store");
  const body = await response.json();
  assert.deepEqual(body, { state: "login_required", reason: "no_assertion" });
  globalThis.fetch = realFetch;
});

test("not_allowed JWT returns not_allowed with no user or entitlements", async () => {
  const env = envFor("denied-team");
  const token = await signToken(key, claimsFor(env, { email: "denied@example.com", sub: "sub-denied" }));
  const body = await (await callSession(env, token)).json();
  assert.deepEqual(body, { state: "not_allowed", reason: "not_allowed" });
  globalThis.fetch = realFetch;
});

test("active learner gets masked identity, entitlements and consent; no plaintext email", async () => {
  const env = envFor("ok-team");
  const claims = claimsFor(env);
  sql.prepare("INSERT INTO users (user_id,idp_iss,idp_sub,email_normalized,role,status,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?)")
    .run("u-session", claims.iss, claims.sub, "learner@example.com", "learner", "active", NOW, NOW);
  sql.prepare("INSERT INTO user_entitlements (user_id,feature,granted_by,granted_at,revoked_at) VALUES (?,?,?,?,NULL)")
    .run("u-session", "workplace", "owner-uid", NOW);
  const token = await signToken(key, claims);
  const response = await callSession(env, token);
  const text = await response.text();
  assert.ok(!text.includes("learner@example.com"), "never return the full email");
  const body = JSON.parse(text);
  assert.equal(body.state, "ok");
  assert.equal(body.user.emailMasked, "l***@example.com");
  assert.equal(body.user.role, "learner");
  assert.deepEqual(body.entitlements, { workplace: true, detectorSelfListen: false, contrastTts: false });
  assert.equal(body.consent.valid, false, "consent is not written by provisioning");
  assert.equal(typeof body.expiresAt, "number");
  globalThis.fetch = realFetch;
});
