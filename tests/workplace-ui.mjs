// Mounted workplace page: the spoken learning ladder (design review P0-B).
// Tasks are organised 学→练→用 instead of parallel mode buttons; conversation
// is the meeting's Q&A drill sub-mode; clarify-mcq is reachable as a 学 self-check.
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

const { workplaceContent } = await import('../lib/workplace/content/index.ts');
const { parseScenario } = await import('../lib/workplace/scenario.ts');
const fixtures = [];
for (const id of ['standup-backend', 'standup-frontend', 'async-message-backend']) {
  fixtures.push(await parseScenario(workplaceContent.find(s => s.id === id)));
}

const require = createRequire(import.meta.url);
const wrangler = createRequire(require.resolve('wrangler/package.json'));
mkdirSync('.sites-runtime/tests', { recursive: true });
await wrangler('esbuild').build({
  entryPoints: ['app/workplace/page.tsx'], bundle: true, platform: 'node', format: 'esm',
  outfile: '.sites-runtime/tests/workplace-page.mjs', packages: 'external', loader: { '.css': 'empty' },
});
const dom = new JSDOM('<div id="root"></div>', { url: 'https://fixture.example/', pretendToBeVisual: true });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLTextAreaElement', 'Event', 'MouseEvent', 'localStorage'])
  Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key] });
window.scrollTo = () => {};
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { createElement, act } = await import('react');
const { createRoot } = await import('react-dom/client');
const { default: Workplace } = await import('../.sites-runtime/tests/workplace-page.mjs');

const response = (status, data) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
let root, calls, attemptBodies, feedbackReady;
const realFetch = globalThis.fetch;
const mockFetch = async (url, init = {}) => {
  calls.push([String(url), init]);
  if (String(url) === '/api/state') return response(200, { account: 'owner-test', revision: 3 });
  if (String(url) === '/api/workplace/catalog') return response(200, { scenarios: fixtures });
  if (String(url) === '/api/workplace/attempt') {
    attemptBodies.push(JSON.parse(init.body));
    return response(200, { attemptId: 'v2:ui-test', revision: 4 });
  }
  if (String(url).startsWith('/api/workplace/feedback')) {
    return feedbackReady
      ? response(200, { state: 'done', feedback: [{ id: 'f1', feedback: '选 B 正确：提前暴露风险换取决策余量。', evidence: 'B', createdAt: '2026-11-30T00:00:00Z' }] })
      : response(200, { state: 'queued', feedback: [] });
  }
  throw new Error('unexpected fetch ' + url);
};

const text = () => document.body.textContent;
const button = label => [...document.querySelectorAll('button')].find(b => label instanceof RegExp ? label.test(b.textContent) : b.textContent === label);
const flush = async () => act(async () => { await sleep(15); });
const click = async target => { assert.ok(target, 'button not found'); assert.equal(target.disabled, false); await act(async () => target.click()); await flush(); };
async function mount() {
  root = createRoot(document.getElementById('root'));
  await act(async () => root.render(createElement(Workplace)));
  await flush();
}
async function unmount() { if (root) { await act(async () => root.unmount()); root = null; } }

beforeEach(() => { calls = []; attemptBodies = []; feedbackReady = true; globalThis.fetch = mockFetch; });
afterEach(async () => { await unmount(); globalThis.fetch = realFetch; });

test('map presents the 学→练→用 ladder, not parallel mode buttons', async () => {
  await mount();
  assert.ok(text().includes('① 学短语'), 'ladder step 1');
  assert.ok(text().includes('② 独白排练'), 'ladder step 2');
  assert.ok(text().includes('③ 会议实战'), 'ladder step 3');
  assert.ok(text().includes('问答强化是会议的问答子模式'), 'conversation repositioned');
  // Stage chips on cards; the old standalone 🎭 对话 badge is gone.
  assert.ok(text().includes('② 练 · 独白+问答'), 'flagship rehearse chip');
  assert.ok(text().includes('③ 用 · 会议'), 'meeting use chip');
  assert.ok(!text().includes('🎭 对话'), 'no parallel conversation badge');
  assert.ok(!text().includes('🎙 口语'), 'no parallel spoken badge');
});

test('role switch still filters the catalog', async () => {
  await mount();
  await click(button('后端'));
  assert.ok(text().includes('每日站会'), 'backend standup visible');
  assert.ok(!text().includes('② 练 · 独白+问答'), 'frontend flagship hidden');
});

test('scenario page organises tasks into the three ladder stages', async () => {
  await mount();
  await click([...document.querySelectorAll('.scard')].find(c => c.textContent.includes('前端')));
  assert.ok(text().includes('学 · 短语与语气'), 'learn stage');
  assert.ok(text().includes('练 · 独白排练 → 问答强化'), 'rehearse stage');
  assert.ok(text().includes('用 · 会议模拟与异步输出'), 'use stage');
  assert.ok(text().includes('常用搭配'), 'collocations rendered');
  const conv = button(/问答强化/);
  assert.ok(conv, 'conversation drill button');
  assert.ok(conv.textContent.includes('会议子模式'), 'labelled as meeting sub-mode');
  assert.ok(button(/独白排练/), 'spoken rehearsal button');
  assert.ok(button(/会议模拟/), 'meeting button');
  assert.ok(button(/异步写作/), 'writing button');
  assert.ok(text().includes('任务成功标准'), 'criteria kept');
});

test('async-writing pack keeps the ladder without a meeting stage task', async () => {
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('异步消息'));
  assert.ok(card, 'async pack card');
  await click(card);
  assert.ok(button(/异步写作/), 'writing in use stage');
  assert.ok(button(/独白排练/), 'spoken rehearsal present');
  assert.ok(!button(/会议模拟/), 'no meeting for solo async surface');
});

test('difficulty gradient: level chips filter the catalog and badge the cards', async () => {
  await mount();
  // Fixtures: standup-backend (foundation), standup-frontend (foundation),
  // async-message-backend (foundation) — all foundation, so 进阶 empties the map.
  assert.ok(button('全部难度'), 'level filter row');
  assert.ok(button('入门') && button('进阶') && button('高阶'), 'three levels');
  assert.ok(text().includes('入门'), 'level badge on cards');
  await click(button('进阶'));
  assert.ok(text().includes('当前角色 × 难度组合暂无已发布的场景包'), 'empty state for filtered-out level');
  await click(button('入门'));
  assert.ok([...document.querySelectorAll('.scard')].length === 3, 'foundation packs restored');
});

test('feedback view shows the success-criteria reference panel', async () => {
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
  await click(button(/理解自测/));
  await click([...document.querySelectorAll('[role="radio"]')][1]);
  await click(button(/提交选择并获取讲解/));
  assert.ok(text().includes('任务成功标准对照'), 'criteria reference panel in feedback');
  assert.ok(text().includes('进展与计划简洁对照'), 'actual criterion listed');
});

test('clarify-mcq is reachable as a 学 self-check and submits the picked index', async () => {
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
  await click(button(/理解自测/));
  const options = [...document.querySelectorAll('[role="radio"]')];
  assert.equal(options.length, 3, 'three choices');
  const submit = button(/提交选择并获取讲解/);
  assert.ok(submit, 'mcq submit button');
  assert.equal(submit.disabled, true, 'disabled before a pick');
  await click(options[1]);
  assert.equal(submit.disabled, false, 'enabled after a pick');
  await click(submit);
  assert.equal(attemptBodies.length, 1);
  assert.equal(attemptBodies[0].response, '1', 'zero-based picked index');
  assert.equal(attemptBodies[0].scenarioId, 'standup-backend');
  assert.equal(attemptBodies[0].recordingId, undefined, 'no recording for mcq');
  assert.ok(text().includes('选 B 正确'), 'feedback shown');
  assert.ok(button(/再测一次/), 'mcq retry button');
});
