// V2 Phase B — shared client types & honest progress aggregation for the
// workplace track (used by both /workplace and the dual-track Reports panel).
// Honesty rule: ONLY observable counts and explicitly-labelled subjective
// readiness self-ratings — NEVER IELTS bands or numeric proficiency scores.

export type ReadinessLevel = 'not_ready' | 'with_notes' | 'ready';

export type PhrasebookEntry = {
  id: string;
  en: string;
  zh: string;
  scenarioId: string;
  surface: string;
  roleLens: string;
  rung?: 'direct' | 'softened' | 'diplomatic';
  savedAt: string;
  reviewStep?: number;
  lastReviewedAt?: string;
  dueAt?: string;
};

export type ReadinessEntry = {
  attemptId: string;
  scenarioId: string;
  surface: string;
  roleLens: string;
  level: ReadinessLevel;
  at: string;
};

export type AsrFlagEntry = {
  attemptId: string;
  scenarioId: string;
  note: string;
  at: string;
};

export type CriteriaSummary = {
  observed: number;
  partial: number;
  unobserved: number;
};

export type RecentAttempt = {
  attemptId?: string;
  scenarioId: string;
  surface?: string;
  roleLens?: string;
  taskIndex: number;
  taskKind?: string;
  criteriaSummary?: CriteriaSummary;
  at: string;
};

export type WorkplaceNamespace = {
  profile?: { role?: string };
  lastAttempt?: RecentAttempt;
  recentAttempts?: RecentAttempt[];
  phrasebook?: PhrasebookEntry[];
  readiness?: ReadinessEntry[];
  asrFlags?: AsrFlagEntry[];
};

export const READINESS_META: Record<ReadinessLevel, { label: string; short: string; cls: string }> = {
  not_ready: { label: '还不敢，需要再练', short: '还不敢', cls: 'r-low' },
  with_notes: { label: '看小抄敢上场', short: '看小抄敢', cls: 'r-mid' },
  ready: { label: '明天敢直接用', short: '敢直接用', cls: 'r-high' },
};

export const WORKPLACE_SURFACE_ZH: Record<string, string> = {
  standup: '每日站会', 'code-review': 'Code Review 评论', 'debug-help': '求助 Debugging',
  'async-message': '异步消息', 'requirement-clarify': '需求澄清 / 评审', triage: 'Triage / 报 Bug',
  kickoff: '项目动员会', 'test-case-review': '用例评审', 'weekly-sync': '周会', retro: '总结会 / Retro',
  demo: 'Feature Demo', interview: '技术面试', postmortem: 'Incident Postmortem', 'design-critique': '设计评审',
  escalation: '风险升级与延期', 'stakeholder-pushback': '干系人推回与博弈', 'release-gate': '发布 Go/No-Go 门禁',
  'customer-discovery': '用户访谈与体感复盘', facilitation: '会议控场与打断', 'dependency-sync': '跨组依赖协商',
  'metric-storytelling': '数据与实验叙事',
  // V3 P1 surfaces (D2/D3/E1)
  'one-on-one': '1:1 管理沟通',
  'performance-conversation': '绩效校准与反馈',
  'stakeholder-update': '高管与干系人同步',
  'self-intro': '英文自我介绍',
  'interview-recruiter-screen': 'HR 初筛通话',
  'interview-behavioral': '行为面试 (STAR)',
  'interview-technical-explain': '技术架构深挖',
  'offer-negotiation': 'Offer 与定级沟通',
  handoff: 'On-call 值班交接',
};

export type WeeklyAssignment = {
  id?: string;
  scenarioId: string;
  scenarioVersion: string;
  weekKey: string;
  assignedAt?: string;
};

/** Return ISO-8601 week key in UTC, e.g. "2026-W49". */
export function currentIsoWeekKey(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/** Pick up to 3 role-matched scenarios spanning foundation → working → advanced, preferring unpracticed packs first. */
export function recommendWeeklyPack<T extends { id: string; roleLens: string; level?: string }>(
  scenarios: T[],
  role: string,
  practicedIds: Set<string>,
  preferredStartLevel?: string | null,
): T[] {
  const pool = role && role !== 'all'
    ? scenarios.filter(s => s.roleLens === role)
    : scenarios;
  if (!pool.length) return [];
  const chosen: T[] = [];
  const used = new Set<string>();
  const pickFrom = (candidates: T[]) => {
    const fresh = candidates.find(c => !used.has(c.id) && !practicedIds.has(c.id));
    const hit = fresh ?? candidates.find(c => !used.has(c.id));
    if (hit) {
      chosen.push(hit);
      used.add(hit.id);
    }
  };
  for (const lv of ['foundation', 'working', 'advanced']) {
    pickFrom(pool.filter(s => s.level === lv));
  }
  while (chosen.length < 3 && chosen.length < pool.length) {
    pickFrom(pool);
  }
  return chosen;
}

export const WORKPLACE_ROLE_ZH: Record<string, string> = {
  fullstack: '全栈工程师', architect: '架构师', qa: '测试工程', pm: '产品经理', designer: 'UI 设计师',
  frontend: '前端工程师', backend: '后端工程师', devops: 'DevOps 工程师',
  'project-manager': '项目经理', 'product-manager': '产品经理',
  'engineering-manager': '研发经理 (EM)', 'job-seeker': '求职面试',
};

export const WORKPLACE_LEVEL_ZH: Record<string, string> = {
  starter: '零基础热身',
  foundation: '入门',
  working: '进阶',
  advanced: '高阶',
};

export const WORKPLACE_ROLE_CHIPS: { key: string; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'frontend', label: '前端' },
  { key: 'backend', label: '后端' },
  { key: 'fullstack', label: '全栈' },
  { key: 'qa', label: '测试' },
  { key: 'devops', label: 'DevOps' },
  { key: 'project-manager', label: '项目经理' },
  { key: 'product-manager', label: '产品经理' },
  { key: 'engineering-manager', label: '研发经理' },
  { key: 'job-seeker', label: '求职面试' },
];

export const WORKPLACE_LEVEL_CHIPS: { key: string; label: string }[] = [
  { key: 'all', label: '全部难度' },
  { key: 'starter', label: '零基础热身' },
  { key: 'foundation', label: '入门' },
  { key: 'working', label: '进阶' },
  { key: 'advanced', label: '高阶' },
];

export type SurfaceProgressRow = {
  surface: string;
  attempts: number;
  observed: number;
  partial: number;
  unobserved: number;
  latestReadiness?: ReadinessLevel;
  latestAt: string;
};

export type WorkplaceProgressSummary = {
  totalAttempts: number;
  uniqueSurfaces: number;
  phrasebookCount: number;
  readinessCount: number;
  readyOrNotesCount: number;
  bySurface: SurfaceProgressRow[];
};

export function inferSurfaceFromId(scenarioId: string): string {
  const known = Object.keys(WORKPLACE_SURFACE_ZH).sort((a, b) => b.length - a.length);
  return known.find(sf => scenarioId === sf || scenarioId.startsWith(sf + '-')) ?? scenarioId;
}

/** Aggregate observable rehearsal counts and subjective readiness per surface. */
export function summarizeWorkplaceProgress(wp?: WorkplaceNamespace | null): WorkplaceProgressSummary {
  const attempts = Array.isArray(wp?.recentAttempts)
    ? wp!.recentAttempts
    : wp?.lastAttempt ? [wp.lastAttempt] : [];
  const readiness = Array.isArray(wp?.readiness) ? wp!.readiness : [];
  const phrasebook = Array.isArray(wp?.phrasebook) ? wp!.phrasebook : [];

  const map = new Map<string, SurfaceProgressRow>();
  for (const a of attempts) {
    const sf = a.surface || inferSurfaceFromId(a.scenarioId);
    const cur = map.get(sf) ?? { surface: sf, attempts: 0, observed: 0, partial: 0, unobserved: 0, latestAt: a.at };
    cur.attempts += 1;
    if (a.criteriaSummary) {
      cur.observed += a.criteriaSummary.observed;
      cur.partial += a.criteriaSummary.partial;
      cur.unobserved += a.criteriaSummary.unobserved;
    }
    if (a.at > cur.latestAt) cur.latestAt = a.at;
    map.set(sf, cur);
  }
  for (const r of readiness) {
    const sf = r.surface || inferSurfaceFromId(r.scenarioId);
    const cur = map.get(sf) ?? { surface: sf, attempts: 0, observed: 0, partial: 0, unobserved: 0, latestAt: r.at };
    if (!cur.latestReadiness || r.at >= cur.latestAt) {
      cur.latestReadiness = r.level;
    }
    if (r.at > cur.latestAt) cur.latestAt = r.at;
    map.set(sf, cur);
  }

  const bySurface = [...map.values()].sort((a, b) => b.latestAt.localeCompare(a.latestAt));
  return {
    totalAttempts: attempts.length,
    uniqueSurfaces: bySurface.length,
    phrasebookCount: phrasebook.length,
    readinessCount: readiness.length,
    readyOrNotesCount: readiness.filter(r => r.level === 'ready' || r.level === 'with_notes').length,
    bySurface,
  };
}

// V3 F3: Spaced repetition for Phrasebook (1 / 3 / 7 / 14 days), role progression
// path (已完成 / 进行中 / 建议下一步), and estMinutes-budgeted weekly plan.
export const SPACED_INTERVAL_DAYS = [1, 3, 7, 14] as const;

export function isPhraseDue(entry: PhrasebookEntry, nowMs = Date.now()): boolean {
  if (entry.dueAt) {
    const t = Date.parse(entry.dueAt);
    return Number.isFinite(t) ? t <= nowMs : true;
  }
  const saved = Date.parse(entry.savedAt);
  if (!Number.isFinite(saved)) return true;
  return saved + 86_400_000 <= nowMs;
}

export function nextPhraseReviewFields(currentStep?: number, nowMs = Date.now()): {
  reviewStep: number;
  lastReviewedAt: string;
  dueAt: string;
} {
  const prev = typeof currentStep === 'number' && Number.isInteger(currentStep) && currentStep >= 0
    ? currentStep
    : -1;
  const reviewStep = Math.min(SPACED_INTERVAL_DAYS.length - 1, prev + 1);
  const days = SPACED_INTERVAL_DAYS[reviewStep];
  return {
    reviewStep,
    lastReviewedAt: new Date(nowMs).toISOString(),
    dueAt: new Date(nowMs + days * 86_400_000).toISOString(),
  };
}

export type RolePathStatus = '已完成' | '进行中' | '建议下一步';
export type RolePathStep = {
  level: 'starter' | 'foundation' | 'working' | 'advanced';
  label: string;
  total: number;
  completed: number;
  status: RolePathStatus;
  suggestedId?: string;
  suggestedSurface?: string;
};

export function computeRoleProgressionPath<T extends { id: string; roleLens: string; surface: string; level?: string }>(
  scenarios: T[],
  role: string,
  practicedIds: Set<string>,
): RolePathStep[] {
  const pool = role && role !== 'all' ? scenarios.filter(s => s.roleLens === role) : scenarios;
  const levels = ['starter', 'foundation', 'working', 'advanced'] as const;
  let assignedNext = false;
  const out: RolePathStep[] = [];
  for (const lv of levels) {
    const items = pool.filter(s => s.level === lv);
    if (!items.length) continue;
    const completed = items.filter(s => practicedIds.has(s.id)).length;
    const nextItem = items.find(s => !practicedIds.has(s.id)) ?? items[0];
    let status: RolePathStatus;
    if (completed >= items.length) {
      status = '已完成';
    } else if (completed > 0) {
      status = '进行中';
      assignedNext = true;
    } else if (!assignedNext) {
      status = '建议下一步';
      assignedNext = true;
    } else {
      status = '建议下一步';
    }
    out.push({
      level: lv,
      label: WORKPLACE_LEVEL_ZH[lv] ?? lv,
      total: items.length,
      completed,
      status,
      suggestedId: nextItem?.id,
      suggestedSurface: nextItem?.surface,
    });
  }
  return out;
}

export function computeWeeklyMinutesPlan<T extends { id: string; roleLens: string; surface: string; level?: string; estMinutes?: number }>(
  weeklyMinutesGoal: number | null | undefined,
  scenarios: T[],
  practicedIds: Set<string>,
  role: string,
  preferredStartLevel?: string | null,
): { targetMinutes: number; plannedMinutes: number; items: T[] } {
  const targetMinutes = weeklyMinutesGoal && weeklyMinutesGoal >= 10 ? weeklyMinutesGoal : 60;
  const rolePool = role && role !== 'all' ? scenarios.filter(s => s.roleLens === role) : scenarios;
  const pool = rolePool.length ? rolePool : scenarios;
  const order = preferredStartLevel === 'starter'
    ? ['starter', 'foundation', 'working', 'advanced']
    : ['foundation', 'starter', 'working', 'advanced'];
  const ranked = [...pool].sort((a, b) => {
    const aUnpracticed = practicedIds.has(a.id) ? 1 : 0;
    const bUnpracticed = practicedIds.has(b.id) ? 1 : 0;
    if (aUnpracticed !== bUnpracticed) return aUnpracticed - bUnpracticed;
    return order.indexOf(a.level ?? 'working') - order.indexOf(b.level ?? 'working');
  });

  const items: T[] = [];
  let plannedMinutes = 0;
  for (const sc of ranked) {
    const est = sc.estMinutes ?? (sc.level === 'starter' ? 4 : sc.level === 'advanced' ? 8 : 6);
    if (items.length > 0 && plannedMinutes + est > targetMinutes + 5) continue;
    items.push(sc);
    plannedMinutes += est;
    if (plannedMinutes >= targetMinutes || items.length >= 8) break;
  }
  return { targetMinutes, plannedMinutes, items };
}
