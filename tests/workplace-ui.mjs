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
// Deliberately put async-message FIRST to verify tier sorting puts standup ahead of it.
for (const id of ['async-message-backend', 'standup-backend', 'standup-frontend']) {
  fixtures.push(await parseScenario(workplaceContent.find(s => s.id === id)));
}
const releaseGateQaFixture = await parseScenario(workplaceContent.find(s => s.id === 'release-gate-qa'));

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
let root, calls, attemptBodies, statePuts, assignedPosts, mockAssignments, customCatalog, feedbackReady, customFeedbackResponse, customStatePayload, customReviewStatus;
const realFetch = globalThis.fetch;
const mockFetch = async (url, init = {}) => {
  calls.push([String(url), init]);
  if (String(url) === '/api/session') return response(200, { state: 'ok', reason: 'ok', user: { emailMasked: 'o***@example.com', role: 'learner' }, entitlements: { workplace: true, detectorSelfListen: false, contrastTts: false }, consent: { version: null, at: null, required: 'voice-processing-v1', valid: true }, expiresAt: null });
  if (String(url) === '/api/workplace/review-status') return response(200, customReviewStatus ?? { executor: 'local', online: true, queued: 0, running: 0, etaSeconds: 0 });
  if (String(url) === '/api/state') return response(200, customStatePayload ?? { account: 'owner-test', revision: 3 });
  if (String(url) === '/api/workplace/catalog') return response(200, { scenarios: customCatalog ?? fixtures });
  if (String(url).startsWith('/api/workplace/assignments')) {
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      assignedPosts.push(body);
      mockAssignments.push({ ...body, assignedAt: '2026-12-01T00:00:00Z' });
      // Real route contract: assignScenario returns { assigned: boolean }, NOT
      // the row. The UI must build its local card from the request it sent.
      return response(200, { assigned: true });
    }
    return response(200, { assignments: mockAssignments });
  }
  if (String(url) === '/api/workplace/state') {
    const body = JSON.parse(init.body);
    statePuts.push(body);
    return response(200, { revision: (body.revision ?? 3) + 1, workplace: body.workplace });
  }
  if (String(url) === '/api/workplace/attempt') {
    attemptBodies.push(JSON.parse(init.body));
    return response(200, { attemptId: 'v2:ui-test-' + attemptBodies.length, revision: 3 + attemptBodies.length });
  }
  if (String(url).startsWith('/api/workplace/feedback')) {
    if (customFeedbackResponse) return response(200, customFeedbackResponse);
    return feedbackReady
      ? response(200, { state: 'done', stage: 'explain', kind: 'text', feedback: [{ id: 'f1', feedback: '选 B 正确：提前暴露风险换取决策余量。', evidence: 'B', createdAt: '2026-11-30T00:00:00Z' }] })
      : response(200, { state: 'running', stage: 'acoustic', kind: 'speaking', feedback: [] });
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

beforeEach(() => {
  calls = [];
  attemptBodies = [];
  statePuts = [];
  assignedPosts = [];
  mockAssignments = [];
  customCatalog = null;
  feedbackReady = true;
  customFeedbackResponse = null;
  customStatePayload = null;
  customReviewStatus = null;
  localStorage.clear();
  window.history.replaceState(null, '', '/');
  globalThis.fetch = mockFetch;
});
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

test('Phase A1: daily tier sorts standup before async-message and hides internal version/rubricRef', async () => {
  await mount();
  const titles = [...document.querySelectorAll('.scard .t')].map(el => el.textContent);
  assert.equal(titles[0], '每日站会', 'standup sorted first even when catalog returns async-message first');
  assert.equal(titles[titles.length - 1], '异步消息', 'async-message sorted after standup');
  assert.ok(!document.querySelector('.scard .pill'), 'no raw version pill on map cards');
  await click([...document.querySelectorAll('.scard')][0]);
  assert.ok(!text().includes('workplace-standup-v1'), 'internal rubricRef hidden on scenario page');
});

test('Phase A1: role selection persists across remount via localStorage', async () => {
  await mount();
  await click(button('后端'));
  await unmount();
  window.history.replaceState(null, '', '/');
  await mount();
  assert.equal(button('后端').getAttribute('aria-selected'), 'true', 'role restored from localStorage');
  assert.ok(!text().includes('前端工程师'), 'non-selected role still filtered out');
});

test('Phase A5: practice view includes collapsible cheat sheet and live writing word count', async () => {
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('异步消息'));
  await click(card);
  await click(button(/异步写作/));
  assert.ok(text().includes('展开本场小抄'), 'cheat sheet drawer present');
  assert.ok(text().includes('目标短语'), 'phrases accessible inside practice');
  assert.ok(text().includes('当前 0 词'), 'live word count shown');
});

test('Phase A4: structured feedback renders three-state criteria, self-listen contrast, and collapsible honesty drawer', async () => {
  customFeedbackResponse = {
    state: 'done',
    stage: 'explain',
    kind: 'speaking',
    recordingId: '82e1c56f-bbfd-43e0-8788-063055175766',
    feedback: [{
      id: 'f-struct',
      evidence: '录音 82e1c56f-bbfd-43e0-8788-063055175766；已校准韵律证据：总时长 7.92 秒',
      createdAt: '2026-12-01T00:00:00Z',
      feedback: [
        '一、评估',
        '任务成功对照',
        '进展与计划简洁对照',
        '观察到。交代了冻结时间。',
        '风险提前暴露并量化影响',
        '部分观察。未量化耗时。',
        '带上需要的决定与责任人',
        '观察到。明确了责任人。',
        '不展开实现细节',
        '本次未观察。展开了实现细节。',
        '总体判断：任务完成度高；未发现可核实的音素错误。',
        '二、精确引文',
        '"The payment schema freezes end of day today."',
        '三、建议改写',
        'Diplomatic: "Just a heads-up: the payment schema freezes today."',
        '四、修改原因',
        '1. 节奏紧凑。',
        '五、下一步',
        '练习在 today 后短停顿。',
        '六、建议自听对比（非错误断言）：',
        '1. 在 1.71 秒处的 end，可对比标准读音自听判断。',
        '七、你的发音画像（建议性质）：',
        '音素断言门当前关闭。',
        '【T1 可靠性披露】本次停顿检测阈值倍数 1.60（来源：default_insufficient_labels）。',
      ].join('\n'),
    }],
  };
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
  await click(button(/理解自测/));
  await click([...document.querySelectorAll('[role="radio"]')][1]);
  await click(button(/提交选择并获取讲解/));
  assert.ok(text().includes('✓ 观察到'), 'observed badge rendered');
  assert.ok(text().includes('◐ 部分观察'), 'partial badge rendered');
  assert.ok(text().includes('○ 本次未观察'), 'unobserved badge rendered');
  assert.ok(text().includes('回听 我的 end'), 'learner clip player mounted for self-listen');
  assert.ok(document.querySelector('audio[src*="/api/workplace/recording?id=82e1c56f-bbfd-43e0-8788-063055175766"]'), 'workplace recording playback wired');
  assert.ok(document.querySelector('details.honesty-drawer'), 'honesty disclosure tucked into collapsible drawer');
  assert.ok(text().includes('T1 可靠性披露'), 'honesty disclosure text preserved verbatim');
});

test('Phase A4: waiting state shows human-readable stage progress instead of raw polling jargon', async () => {
  feedbackReady = false;
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
  await click(button(/理解自测/));
  await click([...document.querySelectorAll('[role="radio"]')][1]);
  await click(button(/提交选择并获取讲解/));
  assert.ok(text().includes('教练分析中：分析声学与节奏'), 'stage progress displayed');
  assert.ok(!text().includes('每 2.5 秒轮询一次'), 'raw polling jargon removed');
});

test('Phase A1 & A3: resume banner appears from server lastAttempt and meeting defaults to non-blocking continuous flow', async () => {
  customStatePayload = {
    account: 'owner-test',
    revision: 5,
    state: {
      workplace: {
        lastAttempt: { scenarioId: 'standup-backend', taskIndex: 0, attemptId: 'v2:prev-1', at: '2026-12-01T00:00:00Z' },
      },
    },
  };
  await mount();
  assert.ok(text().includes('继续上次排练'), 'resume banner rendered from server state');
  assert.ok(text().includes('已练过'), 'practiced badge shown on scenario card');
  await click(button(/继续排练/));
  await click(button(/会议模拟/));
  assert.ok(text().includes('逐轮等反馈模式（默认连贯不中断）'), 'pace toggle defaults to non-blocking continuous mode');
  assert.ok(text().includes('提交本回合并继续会议'), 'non-blocking submit CTA rendered');
  assert.ok(text().includes('展开本场小抄'), 'cheat sheet available during meeting');
});

test('Phase B1: meeting room provides listening-first subtitle toggle, speed controls, and auto-play', async () => {
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
  await click(button(/会议模拟/));
  assert.ok(button(/自动连播到我发言/), 'auto-play sequence button');
  assert.ok(button('盲听') && button('仅英文') && button('中英对照'), 'three subtitle modes');
  assert.ok(button('0.85×') && button('1×') && button('1.15×'), 'three speed controls');
  await click(button('盲听'));
  assert.ok(text().includes('盲听模式'), 'blind mode hides transcript until revealed');
  await click(button('看原文'));
  assert.ok(text().includes('checkout sprint'), 'per-bubble reveal restores English text');
});

test('Phase B2 & B5: 10s in-place micro-drill, subjective readiness self-rating, and honest progress view', async () => {
  customFeedbackResponse = {
    state: 'done',
    stage: 'explain',
    kind: 'speaking',
    recordingId: '82e1c56f-bbfd-43e0-8788-063055175766',
    feedback: [{
      id: 'f-b2',
      evidence: '录音 82e1c56f-bbfd-43e0-8788-063055175766；已校准韵律证据',
      createdAt: '2026-12-01T00:00:00Z',
      feedback: [
        '一、评估',
        '进展与计划简洁对照',
        '观察到。交代清晰。',
        '风险提前暴露并量化影响',
        '部分观察。缺少具体数字。',
        '二、精确引文',
        '"The schema freezes today at 3 .m."',
        '五、下一步',
        '在 today 后短停顿再说 at 3 p.m.。',
      ].join('\n'),
    }],
  };
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
  await click(button(/理解自测/));
  await click([...document.querySelectorAll('[role="radio"]')][1]);
  await click(button(/提交选择并获取讲解/));
  // B2: 10s micro-drill toggle
  const drillBtn = button(/立即 10 秒跟练这一句/);
  assert.ok(drillBtn, '10s micro-drill button shown inside next step');
  await click(drillBtn);
  assert.ok(text().includes('10 秒微练录音'), 'inline micro-drill recorder opens');
  // B5: subjective readiness self-rating
  assert.ok(text().includes('主观信心自评 · 非客观能力评分'), 'readiness explicitly labelled subjective');
  await click(button('明天敢直接用'));
  assert.equal(statePuts.length, 1);
  assert.equal(statePuts[0].workplace.readiness[0].level, 'ready');
  // B5: honest progress view
  await click(button(/查看历史与进度/));
  assert.ok(text().includes('按协作面汇总'), 'progress hub view opens');
  assert.ok(text().includes('自评：敢直接用'), 'subjective readiness displayed in progress table');
});

test('Phase B3: artifact-native writing studio supports genre chrome, prefix chips, and v1->v2 diff revision loop', async () => {
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('异步消息'));
  await click(card);
  await click(button(/异步写作/));
  assert.ok(text().includes('PRD / RFC One-Pager'), 'genre-authentic artifact badge');
  assert.ok(text().includes('结构脚手架（边写边勾选）'), 'interactive structure checklist');
  assert.ok(button(/复制英文成品/), 'copy artifact button');
  // Insert a prefix chip and submit draft v1
  await click(button(/\+ Problem:/));
  await click(button(/提交并获取反馈/));
  assert.ok(button(/二稿改进（带词级 Diff）/), 'revision CTA in feedback');
  await click(button(/二稿改进（带词级 Diff）/));
  assert.ok(text().includes('二稿修订对照（复用词级 Diff）'), 'two-draft diff workspace opens on revision');
});

test('Phase B4: personal phrasebook saves phrases via PUT /api/workplace/state and renders in 上会句库 tab', async () => {
  await mount();
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
  const saveBtn = button(/☆ 收藏/);
  assert.ok(saveBtn, 'phrase save button present');
  await click(saveBtn);
  assert.equal(statePuts.length, 1);
  assert.equal(statePuts[0].workplace.phrasebook.length, 1);
  assert.ok(text().includes('★ 已藏'), 'saved state reflected');
  // Return to hub and open phrasebook tab
  const backLink = [...document.querySelectorAll('.crumb a')].find(a => a.textContent === '职场英语');
  assert.ok(backLink, 'workplace crumb link');
  await act(async () => backLink.click());
  await flush();
  await click(button(/上会句库（1）/));
  assert.ok(text().includes('我的上会句库'), 'phrasebook tab opens');
  await click(button('移除'));
  assert.ok(text().includes('还没有收藏句式'), 'phrase removed cleanly');
});

test('Phase C3: weekly rehearsal pack generates role-matched assignments and launches 5-minute quick prep', async () => {
  await mount();
  assert.ok(text().includes('本周排练包'), 'weekly rehearsal pack bar rendered on map');
  await click(button(/一键生成本周 3 场排练/));
  assert.ok(assignedPosts.length >= 1, 'POST /api/workplace/assignments called');
  assert.ok(text().includes('待排练'), 'assigned cards appear in weekly strip');
  // Regression (prod acceptance 2026-12-01): the POST route returns a boolean,
  // so cards must still render surface titles and launch ops from the request.
  const wcards = [...document.querySelectorAll('.wcard')];
  assert.ok(wcards.length >= 3, 'three weekly cards rendered');
  assert.ok(wcards.every(c => (c.querySelector('b')?.textContent ?? '').trim().length > 0),
    'every weekly card shows a surface title (boolean assigned contract)');
  assert.ok(wcards.every(c => c.querySelector('.wcard-ops')), 'every weekly card keeps launch ops');
  assert.ok(button(/去排练/), 'weekly card 去排练 button present');
  // Launch 5-minute quick prep straight from the weekly strip
  await click(button(/5 分钟磨枪/));
  assert.ok(text().includes('5 分钟临阵磨枪'), 'quick prep view opened');
  assert.ok(text().includes('Step 1 · 1 分钟听顺核心 3 句'), 'step 1 phrases shown');
  assert.ok(text().includes('Step 2 · 2 分钟热身开口'), 'step 2 spoken recorder shown');
  assert.ok(text().includes('Step 3 · 明天上会小抄卡'), 'step 3 copyable cheat card shown');
  assert.ok(button(/复制上会小抄/), 'one-click copy cheat sheet button');
});

test('Phase C2 & C4: release-signoff studio chrome and fail-closed sanitized custom meeting context', async () => {
  customCatalog = [...fixtures, releaseGateQaFixture];
  const setInput = async (selector, value) => {
    const el = document.querySelector(selector);
    assert.ok(el, `input not found: ${selector}`);
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setter.call(el, value);
      el.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
    });
    await flush();
  };
  await mount();
  const qaCard = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('发布 Go/No-Go 门禁'));
  assert.ok(qaCard, 'new Phase C release-gate surface renders on map');
  await click(qaCard);
  await click(button(/异步写作/));
  assert.ok(text().includes('Release Go/No-Go Sign-off'), 'release-signoff writing chrome renders');
  await click(button(/\+ Decision: Conditional Go/));

  // Enter unsanitized email in custom context drawer -> client blocks submit with warning
  await setInput('input[aria-label="自定义会议主题"]', 'Sync with qa@corp.com on release');
  await setInput('input[aria-label="自定义会议目标"]', 'Approve conditional go');
  assert.ok(text().includes('脱敏校验未通过'), 'client privacy guard warns on email');
  assert.equal(button(/提交并获取反馈/).disabled, true, 'submit disabled while custom context fails privacy guard');

  // Replace with clean sanitized context -> passes guard and submits customContext
  await setInput('input[aria-label="自定义会议主题"]', 'Payment release Go/No-Go with Backend Lead');
  await setInput('input[aria-label="自定义风险或请求"]', 'One known cosmetic bug; rollback under 5m');
  assert.ok(text().includes('脱敏校验通过'), 'clean custom context passes client guard');
  await click(button(/提交并获取反馈/));
  assert.equal(attemptBodies.length, 1);
  assert.deepEqual(attemptBodies[0].customContext, {
    topic: 'Payment release Go/No-Go with Backend Lead',
    goal: 'Approve conditional go',
    riskOrAsk: 'One known cosmetic bug; rollback under 5m',
  });
  assert.ok(text().includes('本次排练附带了你自填的脱敏会议背景'), 'honesty badge shown in feedback');
});

test('V3 B2/C1: empty catalog avoids internal jargon; practice and feedback show review status', async () => {
  customCatalog = [];
  await mount();
  assert.ok(text().includes('内容库正在同步'), 'empty catalog shows syncing guidance');
  assert.ok(!text().includes('publish_scenario'), 'learner UI never mentions internal tool names');
  assert.ok(!text().includes('sign_in_required'), 'learner UI never renders raw error codes');
  await unmount();

  customCatalog = null;
  feedbackReady = false;
  customReviewStatus = { executor: 'local', online: false, queued: 1, running: 0, etaSeconds: null };
  await mount();
  await click([...document.querySelectorAll('.scard')].find(c => c.textContent.includes('异步消息')));
  await click(button(/异步写作/));
  assert.ok(text().includes('评审服务离线，录音已保留'), 'practice view shows offline notice');

  customReviewStatus = { executor: 'local', online: true, queued: 2, running: 0, etaSeconds: 90 };
  const textarea = document.querySelector('textarea');
  const taSetter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set;
  await act(async () => {
    taSetter.call(textarea, 'Quick async update covering rollout status and next step.');
    textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true }));
  });
  await flush();
  await click(button(/提交并获取反馈/));
  assert.ok(text().includes('排队 2 项'), 'feedback wait panel shows queue count');
  assert.ok(text().includes('预计约 2 分钟'), 'feedback wait panel shows ETA');
});
