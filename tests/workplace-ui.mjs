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
let profilePuts, customProfile, customAttemptResponse, customCatalogResponse, customStateResponse, quickprepPosts;
let customConsentStatus, consentPosts, dsrPosts;
const realFetch = globalThis.fetch;
if (!URL.createObjectURL) URL.createObjectURL = () => 'blob:mock-export';
if (!URL.revokeObjectURL) URL.revokeObjectURL = () => {};
const mockFetch = async (url, init = {}) => {
  calls.push([String(url), init]);
  const u = String(url);
  if (u === '/api/session') return response(200, { state: 'ok', reason: 'ok', user: { emailMasked: 'o***@example.com', role: 'learner' }, entitlements: { workplace: true, detectorSelfListen: false, contrastTts: false }, consent: { version: null, at: null, required: 'voice-processing-v1', valid: true }, expiresAt: null });
  if (u === '/api/consent') {
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      consentPosts.push(body);
      if (body.action === 'withdraw') {
        customConsentStatus = { version: null, at: null, required: 'voice-processing-v2', valid: false };
        return response(200, { withdrawn: true, jobsStopped: 1 });
      }
      const ver = body.version || 'voice-processing-v2';
      customConsentStatus = { version: ver, at: Date.now(), required: 'voice-processing-v2', valid: true };
      return response(200, { recorded: true, version: ver, action: 'grant' });
    }
    return response(200, customConsentStatus ?? { version: 'voice-processing-v1', at: 1700000, required: 'voice-processing-v2', valid: false });
  }
  if (u === '/api/dsr') {
    const body = JSON.parse(init.body);
    dsrPosts.push(body);
    if (body.kind === 'export') {
      return response(200, { schema: 'bandroom-dsr-export/v1', user: { id: 'owner-test' }, workplaceAttempts: [] });
    }
    return response(200, { jobId: 'dsr-del-1', status: 'completed', rowsDeleted: 3, objectsDeleted: 1 });
  }
  if (u === '/api/workplace/review-status') return response(200, customReviewStatus ?? { executor: 'local', online: true, queued: 0, running: 0, etaSeconds: 0 });
  if (u === '/api/state') return customStateResponse ?? response(200, customStatePayload ?? { account: 'owner-test', revision: 3 });
  if (u === '/api/workplace/catalog') return customCatalogResponse ?? response(200, { scenarios: customCatalog ?? fixtures });
  if (u === '/api/workplace/profile') {
    if (init.method === 'PUT') {
      const body = JSON.parse(init.body);
      profilePuts.push(body);
      customProfile = { ...(customProfile ?? { roleLens: null, startLevel: null, zhMode: null, playbackRate: 1, weeklyMinutes: null, targetDate: null, onboardedAt: null, updatedAt: null }), ...body, updatedAt: Date.now() };
      return response(200, { account: 'owner-test', profile: customProfile });
    }
    return response(200, {
      account: 'owner-test',
      iaMode: 'routed',
      profile: customProfile ?? { roleLens: null, startLevel: null, zhMode: null, playbackRate: 1, weeklyMinutes: null, targetDate: null, onboardedAt: 1700000, updatedAt: 1700000 },
    });
  }
  if (u === '/api/workplace/quickprep') {
    const body = JSON.parse(init.body);
    quickprepPosts.push(body);
    return response(200, {
      source: 'template',
      scenarioId: body.scenarioId,
      brief: body.customContext,
      openingLine: `Heads-up on ${body.customContext.topic}: aiming for ${body.customContext.goal}.`,
      keyPhrases: ['Flagging a risk early — 提前暴露风险'],
      anticipateQuestions: ['What is the rollback time?'],
      fallbackClose: 'I will post a recap after the call.',
      checklist: ['先说结论'],
    });
  }
  if (u.startsWith('/api/workplace/assignments')) {
    if (init.method === 'POST') {
      const body = JSON.parse(init.body);
      assignedPosts.push(body);
      mockAssignments.push({ ...body, assignedAt: '2026-12-01T00:00:00Z' });
      return response(200, { assigned: true });
    }
    return response(200, { assignments: mockAssignments });
  }
  if (u === '/api/workplace/state') {
    const body = JSON.parse(init.body);
    statePuts.push(body);
    return response(200, { revision: (body.revision ?? 3) + 1, workplace: body.workplace });
  }
  if (u.startsWith('/api/workplace/recording')) {
    return response(200, { id: '82e1c56f-bbfd-43e0-8788-063055175766' });
  }
  if (u === '/api/workplace/attempt') {
    if (customAttemptResponse) return customAttemptResponse();
    attemptBodies.push(JSON.parse(init.body));
    return response(200, { attemptId: 'v2:ui-test-' + attemptBodies.length, revision: 3 + attemptBodies.length });
  }
  if (u.startsWith('/api/workplace/feedback')) {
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
async function mount(path = '/workplace/library') {
  window.history.replaceState(null, '', path);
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
  profilePuts = [];
  quickprepPosts = [];
  consentPosts = [];
  dsrPosts = [];
  customConsentStatus = null;
  customCatalog = null;
  customProfile = null;
  customAttemptResponse = null;
  customCatalogResponse = null;
  customStateResponse = null;
  feedbackReady = true;
  customFeedbackResponse = null;
  customStatePayload = null;
  customReviewStatus = null;
  localStorage.clear();
  window.history.replaceState(null, '', '/workplace/library');
  globalThis.fetch = mockFetch;
});
afterEach(async () => { await unmount(); globalThis.fetch = realFetch; });

test('library presents the 学→练→用 ladder stage badges, not parallel mode buttons', async () => {
  await mount('/workplace/library');
  assert.ok(text().includes('① 学短语'), 'learn chip');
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
  assert.ok(text().includes('① 学'), 'learn stage');
  assert.ok(text().includes('② 练'), 'rehearse stage');
  assert.ok(text().includes('③ 用'), 'use stage');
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
  assert.ok(button('全部难度'), 'level filter row');
  assert.ok(button('入门') && button('进阶') && button('高阶'), 'three levels');
  assert.ok(text().includes('入门'), 'level badge on cards');
  await click(button('进阶'));
  assert.ok(text().includes('当前筛选条件下暂无场景'), 'empty state for filtered-out level');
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
  assert.ok(text().includes('任务成功标准'), 'criteria reference panel in feedback');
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
  await mount('/workplace/library');
  await click(button('后端'));
  await unmount();
  await mount('/workplace/library');
  assert.equal(button('后端').getAttribute('aria-pressed'), 'true', 'role restored from localStorage');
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

test('Phase A1 & A3: resume banner appears on Today home and meeting defaults to non-blocking continuous flow', async () => {
  customStatePayload = {
    account: 'owner-test',
    revision: 5,
    state: {
      workplace: {
        lastAttempt: { scenarioId: 'standup-backend', taskIndex: 0, attemptId: 'v2:prev-1', at: '2026-12-01T00:00:00Z' },
      },
    },
  };
  await mount('/workplace');
  assert.ok(text().includes('继续上次'), 'resume banner rendered from server state on Today home');
  await click(button(/场景库/));
  assert.ok(text().includes('已练过'), 'practiced badge shown on scenario card in Library');
  const card = [...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会') && c.textContent.includes('后端'));
  await click(card);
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
  const backLink = [...document.querySelectorAll('.crumb a')].find(a => a.textContent === '今日排练');
  assert.ok(backLink, 'workplace crumb link');
  await act(async () => backLink.click());
  await flush();
  await click(button(/上会句库（1）/));
  assert.ok(text().includes('我的上会句库'), 'phrasebook tab opens');
  await click(button('移除'));
  assert.ok(text().includes('还没有收藏句式'), 'phrase removed cleanly');
});

test('Phase C3: Today home shows weekly rehearsal pack and launches 5-minute rehearsal (?quick=1)', async () => {
  await mount('/workplace');
  assert.ok(text().includes('本周建议 3 项'), 'weekly rehearsal pack rendered on Today home');
  const wcards = [...document.querySelectorAll('.wcard')];
  assert.ok(wcards.length >= 3, 'three weekly cards rendered');
  assert.ok(wcards.every(c => (c.querySelector('b')?.textContent ?? '').trim().length > 0), 'every weekly card shows surface title');
  assert.ok(button(/进入排练/), 'weekly card 进入排练 button present');
  // Launch 5-minute rehearsal straight from Today / weekly strip
  await click(button(/5 分钟排练（会前热身）/));
  assert.ok(text().includes('5 分钟排练 ·'), 'quick rehearsal view opened');
  assert.ok(text().includes('Step 1 · 会前定制背景'), 'step 1 phrases & custom generator shown');
  assert.ok(text().includes('Step 2 · 2 分钟试说录音'), 'step 2 spoken recorder shown');
  assert.ok(text().includes('Step 3 · 明天开会前 1 分钟速览小抄'), 'step 3 copyable cheat card shown');
  assert.ok(button(/一键复制小抄/), 'one-click copy cheat sheet button');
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

test('V3 D1/F1: starter placement quiz saves workplace_profile without IELTS/CEFR labels and recommends starter pack', async () => {
  const starterStandup = await parseScenario(workplaceContent.find(s => s.id === 'starter-standup-backend' || s.id === 'standup-backend'));
  const { starterPacks } = await import('../lib/workplace/content/starter-packs.ts');
  const starterFixture = await parseScenario(starterPacks[0]);
  customCatalog = [starterFixture, ...fixtures];
  customProfile = { roleLens: null, startLevel: null, zhMode: null, playbackRate: 1, weeklyMinutes: null, targetDate: null, onboardedAt: null, updatedAt: null };

  await mount('/workplace');
  assert.ok(text().includes('3 分钟定制起步路线'), 'starter quiz renders when onboardedAt is null');
  assert.ok(!/\b(?:B1|B2|C1|IELTS)\b/i.test(text()), 'quiz and Today UI omit CEFR/IELTS labels');
  await click(button(/刚起步 · 想从 3 句简单短英热身/));
  await click(button(/每周 30 分钟/));
  await click(button(/保存起点并推荐今日场景/));

  assert.equal(profilePuts.length, 1);
  assert.equal(profilePuts[0].startLevel, 'starter');
  assert.equal(profilePuts[0].weeklyMinutes, 30);
  assert.ok(typeof profilePuts[0].onboardedAt === 'number');
  assert.ok(text().includes('零基础热身优先'), 'Today hero adapts to starter priority');
  assert.ok(starterStandup.id.length > 0);
});

test('V3 F1: Library filter parameters (?role=&level=) persist across Back/Forward popstate and ?quick=1 3-click rehearsal works', async () => {
  const { starterPacks } = await import('../lib/workplace/content/starter-packs.ts');
  const starterFixture = await parseScenario(starterPacks[0]);
  customCatalog = [starterFixture, ...fixtures];
  await mount('/workplace/library');

  await click(button('后端'));
  await click(button('入门'));
  assert.ok(window.location.search.includes('role=backend'), 'URL reflects role filter');
  assert.ok(window.location.search.includes('level=foundation'), 'URL reflects level filter');
  const savedLibraryUrl = window.location.pathname + window.location.search;

  await click([...document.querySelectorAll('.scard')].find(c => c.textContent.includes('每日站会')));
  assert.ok(window.location.pathname.includes('/workplace/s/'), 'navigates to scenario URL');

  // Simulate browser Back to library with preserved query filters
  window.history.replaceState(null, '', savedLibraryUrl);
  await act(async () => {
    window.dispatchEvent(new dom.window.Event('popstate'));
  });
  await flush();
  assert.equal(button('后端').getAttribute('aria-pressed'), 'true', 'role filter restored on Back');
  assert.equal(button('入门').getAttribute('aria-pressed'), 'true', 'level filter restored on Back');

  await unmount();
  // ?quick=1 direct link launches 3-click rehearsal card generator
  await mount('/workplace/s/standup-backend?quick=1');
  assert.ok(text().includes('5 分钟排练 · 每日站会'), '?quick=1 opens QuickPrep directly');
  const setInput = async (selector, value) => {
    const el = document.querySelector(selector);
    const setter = Object.getOwnPropertyDescriptor(dom.window.HTMLInputElement.prototype, 'value').set;
    await act(async () => { setter.call(el, value); el.dispatchEvent(new dom.window.Event('input', { bubbles: true })); });
    await flush();
  };
  await setInput('input[aria-label="自定义会议主题"]', 'Latency spike review');
  await setInput('input[aria-label="自定义会议目标"]', 'Agree on canary rollback criteria');
  await click(button(/生成我的 5 分钟排练卡/));
  assert.equal(quickprepPosts.length, 1);
  assert.ok(text().includes('Heads-up on Latency spike review'), 'tailored rehearsal card rendered');
});

test('V3 F1/Decision-9: Settings & Practice persist zhMode + 0.85x/1x/1.15x playbackRate (no 0.8x) and ?ia=legacy works', async () => {
  customProfile = { roleLens: 'backend', startLevel: 'working', zhMode: null, playbackRate: 1, weeklyMinutes: 60, targetDate: null, onboardedAt: 1700000, updatedAt: 1700000 };
  await mount('/workplace/settings');
  assert.ok(!text().includes('0.8×'), 'Decision 9: never offer 0.8x playback speed');
  assert.ok(text().includes('0.85×') && text().includes('1×') && text().includes('1.15×'), 'exact 3 allowed speeds rendered');
  await click(button(/0.85×/));
  await click(button(/中英对照/));
  assert.equal(profilePuts.find(p => p.playbackRate === 0.85)?.playbackRate, 0.85);
  assert.equal(profilePuts.find(p => p.zhMode === 'all')?.zhMode, 'all');

  await unmount();
  await mount('/workplace?ia=legacy');
  assert.ok(text().includes('高频日常'), '?ia=legacy renders full scenario map directly');
});

test('V3 F1: explicit friendly error states (401/403/428/429/422/503) and zero internal jargon across workspace', async () => {
  // Check forbidden internal strings never leak on Today, Library, or Settings
  await mount('/workplace');
  for (const banned of ['publish_scenario', 'sign_in_required', 'rubricRef', 'Quick Prep', '磨枪', 'IELTS 备考', '0.8×']) {
    assert.ok(!text().includes(banned), `Today view contains forbidden term: ${banned}`);
  }
  await unmount();

  // Check catalog/state HTTP error mapping (401, 403, 428, 503)
  const cases = [
    [401, '登录已过期'],
    [403, '暂无职场英语访问权限'],
    [428, '请刷新页面后重试'],
    [503, '服务暂时维护或繁忙'],
  ];
  for (const [status, expectedMsg] of cases) {
    customStateResponse = response(status, { error: 'internal_code' });
    await mount('/workplace');
    assert.ok(text().includes(expectedMsg), `HTTP ${status} shows "${expectedMsg}" cleanly`);
    assert.ok(!text().includes('internal_code'), `HTTP ${status} never leaks raw error code`);
    await unmount();
  }
  customStateResponse = null;

  // Check 422 & 429 on /api/workplace/attempt
  await mount('/workplace/s/async-message-backend');
  await click(button(/异步写作/));
  const textarea = document.querySelector('textarea');
  const taSetter = Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value').set;
  await act(async () => { taSetter.call(textarea, 'Done with migration tests; next deploying.'); textarea.dispatchEvent(new dom.window.Event('input', { bubbles: true })); });
  await flush();

  customAttemptResponse = () => response(422, { error: 'validation_failed', message: '输入格式不符要求' });
  await click(button(/提交并获取反馈/));
  assert.ok(text().includes('输入格式不符要求'), 'HTTP 422 displays user-facing guidance');

  customAttemptResponse = () => response(429, { error: 'quota_exceeded' });
  await click(button(/提交并获取反馈/));
  assert.ok(text().includes('上限'), 'HTTP 429 displays quota ceiling guidance');
});

test('V3 F3: spaced repetition due phrases advance (+1d -> 已巩固) and Progress renders Role Progression Path', async () => {
  customProfile = { roleLens: 'backend', startLevel: 'foundation', zhMode: null, playbackRate: 1, weeklyMinutes: 60, targetDate: null, onboardedAt: 1700000, updatedAt: 1700000 };
  customStatePayload = {
    account: 'owner-test',
    revision: 5,
    state: {
      workplace: {
        roleLens: 'backend',
        recentAttempts: [
          { scenarioId: 'standup-backend', surface: 'standup', roleLens: 'backend', attemptId: 'v2:ui-prev', at: '2026-12-01T00:00:00.000Z' },
        ],
        phrasebook: [
          {
            id: 'standup-backend:0:direct',
            scenarioId: 'standup-backend',
            surface: 'standup',
            roleLens: 'backend',
            rung: 'direct',
            en: 'I finished the API patch yesterday; next migrating auth.',
            zh: '昨天完成接口补丁，下一步迁移鉴权。',
            savedAt: '2026-12-01T00:00:00.000Z',
            dueAt: '2026-12-01T00:00:00.000Z',
            reviewStep: 0,
          },
        ],
      },
    },
  };

  await mount('/workplace');
  assert.ok(text().includes('/ 60 分钟'), 'Today header shows weekly minutes budget from profile');
  assert.ok(text().includes('今日间隔复习'), 'Today shows due phrasebook quick-review card');

  await unmount();
  await mount('/workplace/phrasebook');
  assert.ok(text().includes('支持离线查看 · 到期 1 条'), 'Phrasebook announces offline availability and due count');
  await click(button(/✓ 复习过 \(\+3d\)/));
  assert.equal(statePuts.length, 1);
  assert.equal(statePuts[0].workplace.phrasebook[0].reviewStep, 1, 'review step increments from 0 to 1 (+3d interval)');
  assert.ok(text().includes('已巩固'), 'reviewed phrase moves to consolidated state');

  await unmount();
  await mount('/workplace/progress');
  assert.ok(text().includes('角色成长路线图'), 'Progress view shows Role Progression Path');
  assert.ok(text().includes('已完成') || text().includes('进行中'), 'Progress path renders milestone badges');
});

test('V3 G2/G3: Consent v2 disclosure + DSR export/delete controls + non-PII support snippet', async () => {
  await mount('/workplace/settings');
  assert.ok(text().includes('Cloudflare Workers') && text().includes('DashScope'), 'Consent v2 lists subprocessors');
  assert.ok(text().includes('Break-Glass'), 'Consent v2 discloses admin Break-Glass audit boundary');

  await click(button(/同意并启用语音处理/));
  assert.equal(consentPosts[0]?.action, 'grant');
  assert.equal(consentPosts[0]?.version, 'voice-processing-v2');
  assert.ok(text().includes('已有效授权 (voice-processing-v2)'), 'consent grant updates UI status');

  await click(button(/一键导出全部个人数据/));
  assert.equal(dsrPosts[0]?.kind, 'export');
  assert.ok(text().includes('JSON）已导出'), 'DSR export confirms completion');

  await click(button(/永久删除个人数据与录音/));
  await click(button(/确认永久清除全部数据/));
  assert.equal(dsrPosts[1]?.kind, 'delete');
  assert.ok(text().includes('已完成个人数据与录音彻底清除'), '2-step DSR delete confirms jobId');

  // Verify G3 non-PII support snippet on error
  customStateResponse = response(503, { error: 'service_unavailable' });
  await unmount();
  await mount('/workplace');
  assert.ok(text().includes('报告问题'), 'error alert offers support diagnostics disclosure');
  assert.ok(text().includes('"requestId":"wp-'), 'support disclosure includes opaque wp-* requestId');
  assert.ok(!text().includes('email') && !text().includes('service_unavailable'), 'support block omits PII and raw codes');
});

test('PracticeView: explicit 结束录音 & 结束录音并上传 buttons end 30s recording early and enable submission', async () => {
  localStorage.setItem('bandroom-mic-device', 'default');
  const prevMR = globalThis.MediaRecorder;
  const prevMD = navigator.mediaDevices;
  const prevCreateObj = URL.createObjectURL;
  const prevRevokeObj = URL.revokeObjectURL;
  const prevSetTimeout = globalThis.setTimeout;
  globalThis.setTimeout = (fn, ms, ...args) => prevSetTimeout(fn, ms >= 1000 && ms <= 3000 ? 25 : ms, ...args);
  URL.createObjectURL = () => 'blob:wp-early-stop';
  URL.revokeObjectURL = () => {};
  const makeTrack = () => Object.assign(new dom.window.EventTarget(), { stop() {} });
  Object.defineProperty(navigator, 'mediaDevices', {
    configurable: true,
    value: {
      getUserMedia: async () => { const t = makeTrack(); return { getTracks: () => [t] }; },
      enumerateDevices: async () => [],
    },
  });
  class MockRecorder {
    static isTypeSupported(t) { return t === 'audio/webm;codecs=opus'; }
    state = 'inactive';
    mimeType = 'audio/webm;codecs=opus';
    pause() { this.state = 'paused'; }
    resume() { this.state = 'recording'; }
    start() { this.state = 'recording'; }
    stop() {
      if (this.state === 'inactive') return;
      this.state = 'inactive';
      queueMicrotask(() => {
        this.ondataavailable?.({ data: new Blob(['wp-audio'], { type: this.mimeType }) });
        this.onstop?.();
      });
    }
  }
  globalThis.MediaRecorder = MockRecorder;
  try {
    await mount('/workplace/s/standup-backend/practice');
    await click(document.querySelector('[aria-label="开始录音"]'));
    await act(async () => { await sleep(140); });
    await flush();
    assert.ok(button('结束录音'), 'SessionRecorder shows explicit 结束录音 button');
    assert.ok(button('暂停录音'), 'SessionRecorder keeps 暂停录音 alongside 结束录音');
    const bottomStopBtn = button('结束录音并上传');
    assert.ok(bottomStopBtn && !bottomStopBtn.disabled, 'bottom CTA switches to clickable 结束录音并上传 while recording');

    await click(button('结束录音'));
    await flush();
    assert.ok(text().includes('录音已就绪 ✓'), 'clip uploads immediately after early stop');
    const submitBtn = button(/提交录音并获取反馈/);
    assert.ok(submitBtn && !submitBtn.disabled, 'submit button unlocks right after early stop upload');
    await click(submitBtn);
    assert.equal(attemptBodies.length, 1);
    assert.equal(attemptBodies[0].recordingId, '82e1c56f-bbfd-43e0-8788-063055175766');
  } finally {
    globalThis.setTimeout = prevSetTimeout;
    globalThis.MediaRecorder = prevMR;
    Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: prevMD });
    URL.createObjectURL = prevCreateObj;
    URL.revokeObjectURL = prevRevokeObj;
  }
});
