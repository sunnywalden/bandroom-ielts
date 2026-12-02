// V3 A4: AuthGate renders a reason-specific card and never mounts the
// protected children until /api/session says ok. No network.
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import { JSDOM } from 'jsdom';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import { setTimeout as sleep } from 'node:timers/promises';

const rootUrl = pathToFileURL(process.cwd() + '/');
const mock = source => ({ url: 'data:text/javascript,' + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'cloudflare:workers') return mock('export const env={}');
    if (specifier.startsWith('@/')) return { url: new URL(specifier.slice(2) + '.ts', rootUrl).href, shortCircuit: true };
    if ((specifier.startsWith('./') || specifier.startsWith('../'))
      && !specifier.endsWith('.ts') && !specifier.endsWith('.mjs') && context.parentURL?.startsWith(rootUrl.href)
      && !context.parentURL.includes('node_modules')) {
      return { url: new URL(specifier + '.ts', context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const require = createRequire(import.meta.url);
const wrangler = createRequire(require.resolve('wrangler/package.json'));
mkdirSync('.sites-runtime/tests', { recursive: true });
await wrangler('esbuild').build({
  entryPoints: ['app/auth-gate.tsx'], bundle: true, platform: 'node', format: 'esm',
  outfile: '.sites-runtime/tests/auth-gate.mjs', packages: 'external', loader: { '.css': 'empty' },
});

const dom = new JSDOM('<div id="root"></div>', { url: 'https://fixture.example/workplace?role=backend', pretendToBeVisual: true });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Event', 'localStorage'])
  Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key] });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createElement, act } = await import('react');
const { createRoot } = await import('react-dom/client');
const AuthGate = (await import('../.sites-runtime/tests/auth-gate.mjs'));
const Gate = AuthGate.default;

const response = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
let root, payload;
const realFetch = globalThis.fetch;

async function mount() {
  globalThis.fetch = async url => {
    if (String(url) === '/api/session') return response(200, payload);
    throw new Error('unexpected fetch ' + url);
  };
  root = createRoot(document.getElementById('root'));
  await act(async () => root.render(createElement(Gate, { surface: 'workspace' }, createElement('p', null, 'PROTECTED CONTENT'))));
  await act(async () => { await sleep(15); });
}
async function unmount() { if (root) { await act(async () => root.unmount()); root = null; } }

const text = () => document.body.textContent;

beforeEach(() => {
  window.history.replaceState(null, '', '/workplace?role=backend');
  payload = { state: 'ok', reason: 'ok', user: { emailMasked: 'u***@example.com', role: 'learner' }, entitlements: { workplace: true, detectorSelfListen: false, contrastTts: false }, consent: { version: null, at: null, required: 'voice-processing-v1', valid: false }, expiresAt: null };
});
afterEach(async () => { await unmount(); globalThis.fetch = realFetch; });

test('safeReturnPath accepts only same-site relative paths', () => {
  assert.equal(AuthGate.safeReturnPath('/workplace?role=backend'), '/workplace?role=backend');
  assert.equal(AuthGate.safeReturnPath('/a/b#c'), '/a/b#c');
  for (const value of ['//evil.example', 'https://evil.example', '/\\evil', '\\\\evil', 'javascript:alert(1)', '/a\u0000b', '']) {
    assert.equal(AuthGate.safeReturnPath(value), '/', value);
  }
  assert.match(AuthGate.accessLoginUrl('/workplace'), /^\/cdn-cgi\/access\/login\?redirect_url=%2Fworkplace$/);
});

test('ok mounts the protected content', async () => {
  await mount();
  assert.match(text(), /PROTECTED CONTENT/);
  assert.doesNotMatch(text(), /登录已过期/);
});

test('login_required shows the expired-session card with a full-page Access login link', async () => {
  payload = { state: 'login_required', reason: 'no_assertion' };
  await mount();
  assert.match(text(), /登录已过期/);
  assert.doesNotMatch(text(), /PROTECTED CONTENT/);
  const primary = document.querySelector('a.auth-primary');
  assert.ok(primary);
  assert.equal(primary.getAttribute('href'), '/cdn-cgi/access/login?redirect_url=%2Fworkplace%3Frole%3Dbackend');
});

test('not_allowed is not a login card and shows a masked email + administrator path', async () => {
  payload = { state: 'not_allowed', reason: 'not_allowed', user: { emailMasked: 'u***@example.com' } };
  await mount();
  assert.match(text(), /这个邮箱还没有开通/);
  assert.match(text(), /u\*\*\*@example\.com/);
  assert.doesNotMatch(text(), /登录已过期/);
  assert.equal(document.querySelector('a.auth-primary'), null, 'no re-login loop for an unlisted email');
  assert.ok(document.querySelector('a[href="/cdn-cgi/access/logout"]'), 'switch-email action');
});

test('pending_approval, suspended and identity_conflict each have distinct Chinese copy', async () => {
  for (const [state, copy] of [
    ['pending_approval', /等待管理员批准/],
    ['suspended', /账号已暂停/],
    ['identity_conflict', /还没绑定到已有账号/],
    ['service_unavailable', /登录服务暂时不可用/],
  ]) {
    payload = { state, reason: state === 'service_unavailable' ? 'backend_unavailable' : state };
    await mount();
    assert.match(text(), copy, state);
    assert.doesNotMatch(text(), /PROTECTED CONTENT/, state);
    await unmount();
  }
});

test('ok session within 5 minutes of expiry warns to save drafts/recordings without blocking', async () => {
  payload = {
    state: 'ok',
    reason: 'ok',
    user: { emailMasked: 'u***@example.com', role: 'learner' },
    entitlements: { workplace: true, detectorSelfListen: false, contrastTts: false },
    consent: { version: null, at: null, required: 'voice-processing-v1', valid: false },
    expiresAt: Date.now() + 2 * 60_000,
  };
  await mount();
  assert.match(text(), /PROTECTED CONTENT/);
  assert.match(text(), /5 分钟内过期/);
  const renew = document.querySelector('a.auth-expiry-link');
  assert.ok(renew);
  assert.equal(renew.getAttribute('href'), '/cdn-cgi/access/login?redirect_url=%2Fworkplace%3Frole%3Dbackend');
});
