// V2 Phase A — pure view-model helpers for workplace feedback & catalog order.
// Parses Bandroom's deterministic grounded workplace feedback into honest,
// evidence-first cards without mutating or hiding any honesty disclosures.
import type { WorkplaceScenario } from '@/lib/workplace/scenario';

export type CriterionState = 'observed' | 'partial' | 'unobserved' | 'unknown';

export type ParsedCriterion = {
  label: string;
  state: CriterionState;
  detail: string;
};

export type SelfListenPoint = {
  sec: number;
  word: string;
  raw: string;
};

export type ParsedWorkplaceFeedback = {
  structured: boolean;
  criteria: ParsedCriterion[];
  overall: string;
  quote: string;
  rewrites: string;
  reasons: string;
  nextStep: string;
  selfListen: SelfListenPoint[];
  disclosures: string[];
  raw: string;
};

const LEVEL_ORDER: Record<string, number> = { foundation: 0, working: 1, advanced: 2 };

/** Sort scenarios inside a frequency tier by surface priority, then difficulty, then role. */
export function sortTierScenarios(items: WorkplaceScenario[], surfacesOrder: readonly string[]): WorkplaceScenario[] {
  const rank = (surface: string) => {
    const i = surfacesOrder.indexOf(surface);
    return i >= 0 ? i : surfacesOrder.length;
  };
  return [...items].sort((a, b) =>
    rank(a.surface) - rank(b.surface)
    || (LEVEL_ORDER[a.level ?? 'working'] ?? 1) - (LEVEL_ORDER[b.level ?? 'working'] ?? 1)
    || a.roleLens.localeCompare(b.roleLens),
  );
}

/** Extract a recording UUID from grounded evidence strings like "录音 <uuid>；...". */
export function recordingIdFromEvidence(evidence?: string | null): string | null {
  if (!evidence) return null;
  const m = /录音\s+([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/i.exec(evidence);
  return m ? m[1] : null;
}

const STAGE_ZH: Record<string, string> = {
  read_input: '读取提交内容',
  decode: '解码录音',
  vad: '检测语音片段',
  chunk: '切分音频',
  acoustic: '分析声学与节奏',
  align: '对齐时间轴',
  detect: '生成自听候选',
  validate: '校验诚实性边界',
  explain: '对照任务标准生成证据',
};

/** Learner-facing progress label for workplace review task states and stages. */
export function stageStatusLabel(state: string, stage?: string | null, kind?: string | null, error?: string | null): string {
  if (state === 'done' || state === 'completed') return '评审已完成';
  if (state === 'needs_attention' || state === 'failed') return '本回合评审未能自动完成，可重新提交';
  if (state === 'retry_wait') return '后台暂时繁忙，将自动重试，请稍候';
  if (state === 'blocked') {
    if (error === 'model_provider_arrears') return '评审模型账户欠费，录音已保留；结清账单后重新提交即可';
    if (error === 'model_auth_failed' || error === 'missing_api_key') return '评审服务凭证不可用，录音已保留；请联系管理员';
    if (error === 'invalid_audio_format' || error === 'recording_not_found' || error === 'recording_missing') return '录音无法读取，请重新录制后提交';
    return '本次评审已暂停，录音已保留；可重新提交';
  }
  if (state === 'running') {
    const step = stage ? STAGE_ZH[stage] : undefined;
    if (step) return `教练分析中：${step}…`;
    return kind === 'speaking' ? '教练正在听写并分析录音…' : '教练正在对照任务标准评审…';
  }
  return '已进入评审队列，等待教练领取…';
}

function classifyState(text: string): CriterionState {
  const head = text.trim().slice(0, 40);
  if (/^(?:本次未观察|未观察|not observed)/i.test(head)) return 'unobserved';
  if (/^(?:部分观察|partially observed)/i.test(head)) return 'partial';
  if (/^(?:观察到|observed)/i.test(head)) return 'observed';
  if (/本次未观察|未观察|not observed/i.test(text)) return 'unobserved';
  if (/部分观察|partially observed/i.test(text)) return 'partial';
  if (/观察到|\bobserved\b/i.test(text)) return 'observed';
  return 'unknown';
}

function normalizeWs(s: string): string {
  return s.replace(/\s+/g, ' ').trim();
}

function extractSections(raw: string): Map<string, string> {
  const sections = new Map<string, string>();
  const lines = raw.replace(/\r\n/g, '\n').split('\n');
  let key = '_intro';
  let buf: string[] = [];
  const flush = () => {
    const val = buf.join('\n').trim();
    if (val) sections.set(key, sections.has(key) ? `${sections.get(key)}\n${val}` : val);
    buf = [];
  };
  for (const line of lines) {
    const t = line.trim();
    const sec = /^([一二三四五六七])、\s*([^\n：:]*)(?:[：:]\s*(.*))?$/.exec(t);
    if (sec) {
      flush();
      key = sec[1];
      if (sec[3]?.trim()) buf.push(sec[3].trim());
      continue;
    }
    if (/^【T1\s*可靠性披露】/.test(t)) {
      flush();
      key = 'T1';
      buf.push(t);
      continue;
    }
    buf.push(line);
  }
  flush();
  return sections;
}

function parseCriteriaBlock(block: string, successCriteria: string[]): { criteria: ParsedCriterion[]; overall: string } {
  if (!successCriteria.length) return { criteria: [], overall: block.trim() };
  const lines = block.replace(/\r\n/g, '\n').split('\n');
  let overall = '';
  const overallLines: string[] = [];
  let inOverall = false;
  const matched = new Map<string, string[]>();
  let current: string | null = null;

  for (const rawLine of lines) {
    const t = rawLine.trim();
    if (!t || t === '任务成功对照') continue;
    if (/^总体判断[：:]/.test(t)) {
      inOverall = true;
      overallLines.push(t);
      continue;
    }
    if (inOverall) {
      overallLines.push(t);
      continue;
    }
    const cleanHeading = normalizeWs(t.replace(/^[-*•\d.)、\s#]+/, '').replace(/[：:]\s*$/, ''));
    const hit = successCriteria.find(c => {
      const nc = normalizeWs(c);
      return cleanHeading === nc || cleanHeading.startsWith(nc);
    });
    if (hit) {
      current = hit;
      const nc = normalizeWs(hit);
      const rest = normalizeWs(t.replace(/^[-*•\d.)、\s#]+/, '')).slice(nc.length).replace(/^[：:\s]+/, '').trim();
      matched.set(hit, rest ? [rest] : []);
      continue;
    }
    if (current) matched.get(current)?.push(t);
  }
  overall = overallLines.join('\n').trim();

  const criteria: ParsedCriterion[] = successCriteria.map(label => {
    const detailLines = matched.get(label);
    const detail = detailLines ? detailLines.join(' ').trim() : '';
    const state = detail ? classifyState(detail) : 'unknown';
    return { label, state, detail };
  });
  return { criteria, overall };
}

function parseSelfListen(block: string): SelfListenPoint[] {
  const out: SelfListenPoint[] = [];
  for (const line of block.split('\n')) {
    const t = line.trim();
    // Matches e.g. "1. 在 1.71 秒处的 end，可对比标准读音自听判断。"
    const m = /在\s*(\d+(?:\.\d+)?)\s*秒处(?:的)?\s*([^\s，,。；;：:]+)/.exec(t);
    if (m) {
      const sec = Number(m[1]);
      const word = m[2].replace(/^["'“”‘’`]+|["'“”‘’`]+$/g, '');
      if (Number.isFinite(sec) && word) out.push({ sec, word, raw: t });
    }
  }
  return out;
}

/**
 * Parse Bandroom workplace coach prose into structured, evidence-first cards.
 * Graceful fallback: short/unstructured responses (such as clarify-mcq) set
 * structured=false so callers render the clean raw coaching response.
 */
export function parseWorkplaceFeedback(raw: string, successCriteria: string[]): ParsedWorkplaceFeedback {
  const sections = extractSections(raw);
  const evalBlock = sections.get('一') ?? sections.get('_intro') ?? '';
  const { criteria, overall } = parseCriteriaBlock(evalBlock, successCriteria);
  const matchedCriteriaCount = criteria.filter(c => c.state !== 'unknown').length;
  const hasNumberedSections = sections.has('一') || sections.has('二') || sections.has('三') || sections.has('五');
  const structured = hasNumberedSections || matchedCriteriaCount > 0;

  const selfListen = parseSelfListen(sections.get('六') ?? '');
  const disclosures: string[] = [];
  if (sections.get('七')) disclosures.push(sections.get('七')!);
  if (sections.get('T1')) disclosures.push(sections.get('T1')!);

  return {
    structured,
    criteria,
    overall,
    quote: sections.get('二') ?? '',
    rewrites: sections.get('三') ?? '',
    reasons: sections.get('四') ?? '',
    nextStep: sections.get('五') ?? '',
    selfListen,
    disclosures,
    raw,
  };
}
