'use client';
// V3 F1/D1/E2: Routed modular Workplace Workspace with Today home, Starter Quiz,
// URL-synced Library filters (?role=&level=), 5-min Quick Rehearsal (?quick=1 or
// /quick), Practice & Feedback views, D1 profile sync (zh_mode, playbackRate),
// and ?ia=legacy / BANDROOM_WORKPLACE_IA=legacy zero-downtime rollback.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { requestJSON } from '@/app/request-json';
import AuthGate from '@/app/auth-gate';
import type { MicMode } from '@/app/speaking-recorder';
import { validateCustomContext, type CustomMeetingContext } from '@/lib/workplace/custom-context';
import type { Level, RoleLens, WorkplaceScenario, WorkplaceTask } from '@/lib/workplace/scenario';
import {
  subtitleModeToZhMode,
  zhModeToSubtitleMode,
  type PlaybackRate,
  type SubtitleModeUi,
  type WorkplaceProfileData,
} from '@/lib/workplace/profile-shared';
import { parseWorkplaceFeedback } from './feedback-view';
import { uploadWorkplaceTake } from './recording-client';
import { fetchMeetingTts, fetchWorkplaceItemTts } from './tts-client';
import TodayView from './TodayView';
import LibraryView from './LibraryView';
import ScenarioView from './ScenarioView';
import QuickPrepView from './QuickPrepView';
import PracticeView, { type TurnReview } from './PracticeView';
import FeedbackView, { type FeedbackItem } from './FeedbackView';
import PhrasebookView from './PhrasebookView';
import ProgressView from './ProgressView';
import SettingsView from './SettingsView';
import { ConsentDisclosurePanel } from './PrivacyConsentDialog';
import {
  cachePhrasebookOffline,
  enqueuePendingAudio,
  listPendingAudio,
  readOfflinePhrasebook,
  removePendingAudio,
} from './offline-store';
import {
  WORKPLACE_LEVEL_CHIPS,
  WORKPLACE_ROLE_CHIPS,
  WORKPLACE_SURFACE_ZH,
  currentIsoWeekKey,
  isPhraseDue,
  nextPhraseReviewFields,
  recommendWeeklyPack,
  summarizeWorkplaceProgress,
  type AsrFlagEntry,
  type PhrasebookEntry,
  type ReadinessEntry,
  type ReadinessLevel,
  type RecentAttempt,
  type WeeklyAssignment,
  type WorkplaceNamespace,
} from './workplace-types';
import './workplace.css';

export type WorkspaceView =
  | 'today'
  | 'library'
  | 'phrasebook'
  | 'progress'
  | 'settings'
  | 'scenario'
  | 'quickprep'
  | 'practice'
  | 'feedback';

type FeedbackApiResp = {
  state: string;
  stage?: string | null;
  kind?: string | null;
  recordingId?: string | null;
  lastError?: string | null;
  feedback: FeedbackItem[];
};

const VALID_ROLES = new Set(WORKPLACE_ROLE_CHIPS.map(r => r.key));
const VALID_LEVELS = new Set(WORKPLACE_LEVEL_CHIPS.map(l => l.key));

const ROLE_STORAGE_KEY = 'bandroom-workplace-role';
const HISTORY_STORAGE_KEY = 'bandroom-workplace-recent';
const PHRASEBOOK_STORAGE_KEY = 'bandroom-workplace-phrasebook';
const READINESS_STORAGE_KEY = 'bandroom-workplace-readiness';
const ASR_FLAG_STORAGE_KEY = 'bandroom-workplace-asr-flags';

const DEFAULT_PROFILE: WorkplaceProfileData = {
  roleLens: null,
  startLevel: null,
  zhMode: null,
  playbackRate: 1,
  weeklyMinutes: null,
  targetDate: null,
  onboardedAt: null,
  updatedAt: null,
};

function readJsonStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) as T : fallback;
  } catch { return fallback; }
}
function writeJsonStorage(key: string, val: unknown) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch { /* ignore */ }
}
function readStoredRole(): string {
  try {
    const v = localStorage.getItem(ROLE_STORAGE_KEY);
    return v && VALID_ROLES.has(v) ? v : 'all';
  } catch { return 'all'; }
}
function writeStoredRole(role: string) {
  try {
    if (role === 'all') localStorage.removeItem(ROLE_STORAGE_KEY);
    else localStorage.setItem(ROLE_STORAGE_KEY, role);
  } catch { /* ignore */ }
}

function phraseKey(scenarioId: string, en: string, rung?: string): string {
  return `${scenarioId}::${rung ?? ''}::${en}`;
}

export function friendlyHttpError(status: number, data?: { error?: string; message?: string } | null, type?: string): string {
  if (type === 'opaqueredirect' || status === 401) return '登录已过期，请重新登录后继续。';
  if (status === 403) return '当前账号暂无职场英语访问权限，请刷新或联系管理员确认。';
  if (status === 428) return '账号状态已更新，请刷新页面后重试。';
  if (status === 429) return '当前请求次数或每日预算已达上限，请稍后再试。';
  if (status === 422) return data?.message || '提交内容不符合格式或安全校验要求，请检查后重试。';
  if (status >= 500) return '服务暂时维护或繁忙，你的内容已本地保留，请稍后重试。';
  return '操作未能完成，请检查网络或刷新重试。';
}

type ParsedUrl = {
  view?: WorkspaceView;
  role?: string;
  level?: string;
  scenarioId?: string;
  attemptId?: string;
  taskIndex?: number;
  iaLegacy?: boolean;
};

function parseBrowserLocation(): ParsedUrl {
  if (typeof window === 'undefined') return {};
  const pathname = window.location.pathname || '/workplace';
  const sp = new URLSearchParams(window.location.search);
  const rawRole = sp.get('role');
  const rawLevel = sp.get('level');
  const role = rawRole && VALID_ROLES.has(rawRole) ? rawRole : undefined;
  const level = rawLevel && VALID_LEVELS.has(rawLevel) ? rawLevel : undefined;
  const quick = sp.get('quick') === '1';
  const iaLegacy = sp.get('ia') === 'legacy';
  const taskRaw = sp.get('task');
  const taskIndex = taskRaw !== null && Number.isInteger(Number(taskRaw)) && Number(taskRaw) >= 0
    ? Number(taskRaw)
    : undefined;

  let view: WorkspaceView | undefined;
  let scenarioId = sp.get('scenario')?.trim() || undefined;
  let attemptId: string | undefined;

  if (pathname === '/workplace/library') {
    view = 'library';
  } else if (pathname === '/workplace/phrasebook') {
    view = 'phrasebook';
  } else if (pathname === '/workplace/progress') {
    view = 'progress';
  } else if (pathname === '/workplace/settings') {
    view = 'settings';
  } else if (pathname.startsWith('/workplace/feedback/')) {
    view = 'feedback';
    attemptId = decodeURIComponent(pathname.slice('/workplace/feedback/'.length).split('/')[0] || '');
  } else if (pathname.startsWith('/workplace/s/')) {
    const rest = pathname.slice('/workplace/s/'.length).split('/').filter(Boolean);
    if (rest[0]) scenarioId = decodeURIComponent(rest[0]);
    if (rest[1] === 'practice') view = 'practice';
    else if (rest[1] === 'quick' || quick) view = 'quickprep';
    else view = 'scenario';
  } else if (scenarioId) {
    view = quick ? 'quickprep' : 'scenario';
  } else if (pathname === '/workplace' || pathname === '/') {
    view = iaLegacy ? 'library' : 'today';
  }

  return { view, role, level, scenarioId, attemptId, taskIndex, iaLegacy };
}

function buildRouteUrl(input: {
  view: WorkspaceView;
  role: string;
  level: string;
  scenarioId?: string | null;
  attemptId?: string | null;
  taskIndex?: number;
  iaLegacy?: boolean;
}): string {
  const sp = new URLSearchParams();
  if (input.iaLegacy) sp.set('ia', 'legacy');
  let base = '/workplace';

  if (input.view === 'today') {
    base = '/workplace';
  } else if (input.view === 'library') {
    base = input.iaLegacy ? '/workplace' : '/workplace/library';
    if (input.role && input.role !== 'all') sp.set('role', input.role);
    if (input.level && input.level !== 'all') sp.set('level', input.level);
  } else if (input.view === 'phrasebook') {
    base = '/workplace/phrasebook';
  } else if (input.view === 'progress') {
    base = '/workplace/progress';
  } else if (input.view === 'settings') {
    base = '/workplace/settings';
  } else if (input.view === 'scenario' && input.scenarioId) {
    base = `/workplace/s/${encodeURIComponent(input.scenarioId)}`;
  } else if (input.view === 'quickprep' && input.scenarioId) {
    base = `/workplace/s/${encodeURIComponent(input.scenarioId)}/quick`;
    sp.set('quick', '1');
  } else if (input.view === 'practice' && input.scenarioId) {
    base = `/workplace/s/${encodeURIComponent(input.scenarioId)}/practice`;
    if (input.taskIndex !== undefined && input.taskIndex > 0) sp.set('task', String(input.taskIndex));
  } else if (input.view === 'feedback' && input.attemptId) {
    base = `/workplace/feedback/${encodeURIComponent(input.attemptId)}`;
    if (input.scenarioId) sp.set('scenario', input.scenarioId);
  }

  const q = sp.toString();
  return q ? `${base}?${q}` : base;
}

export function WorkplaceInner({
  initialRoute = 'today',
  initialScenarioId,
  initialAttemptId,
}: {
  initialRoute?: WorkspaceView;
  initialScenarioId?: string;
  initialAttemptId?: string;
}) {
  const [account, setAccount] = useState('');
  const revision = useRef(0);
  const [scenarios, setScenarios] = useState<WorkplaceScenario[]>([]);
  const [profile, setProfile] = useState<WorkplaceProfileData>(DEFAULT_PROFILE);
  const [iaLegacy, setIaLegacy] = useState(false);
  const [quizDismissed, setQuizDismissed] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileNotice, setProfileNotice] = useState('');

  const [role, setRoleState] = useState('all');
  const [level, setLevelState] = useState('all');
  const [locked, setLocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<WorkspaceView>(initialRoute);
  const [selected, setSelected] = useState<WorkplaceScenario | null>(null);
  const [taskIndex, setTaskIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [firstDraft, setFirstDraft] = useState('');
  const [firstDraftFeedback, setFirstDraftFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  const [attemptId, setAttemptId] = useState(initialAttemptId ?? '');
  const [taskState, setTaskState] = useState('');
  const [taskError, setTaskError] = useState<string | null>(null);
  const [taskStageName, setTaskStageName] = useState<string | null>(null);
  const [taskKindName, setTaskKindName] = useState<string | null>(null);
  const [reviewStatus, setReviewStatus] = useState<{
    executor: 'local' | 'cloud' | 'hybrid' | 'none'; online: boolean; providerArrears?: boolean; queued: number; retrying: number; running: number; etaSeconds: number | null;
  } | null>(null);
  const [feedbackRecordingId, setFeedbackRecordingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackItem[]>([]);

  const [recentAttempts, setRecentAttempts] = useState<RecentAttempt[]>([]);
  const [phrasebook, setPhrasebook] = useState<PhrasebookEntry[]>([]);
  const [readinessList, setReadinessList] = useState<ReadinessEntry[]>([]);
  const [asrFlags, setAsrFlags] = useState<AsrFlagEntry[]>([]);
  const [copiedKey, setCopiedKey] = useState('');
  const [stateNotice, setStateNotice] = useState('');

  const [weekKey] = useState(() => currentIsoWeekKey());
  const [weeklyAssignments, setWeeklyAssignments] = useState<WeeklyAssignment[]>([]);
  const [weeklyBusy, setWeeklyBusy] = useState(false);
  const [weeklyNotice, setWeeklyNotice] = useState('');

  const [customTopic, setCustomTopic] = useState('');
  const [customGoal, setCustomGoal] = useState('');
  const [customRisk, setCustomRisk] = useState('');
  const [lastSubmittedCustom, setLastSubmittedCustom] = useState(false);

  const [priorByTask, setPriorByTask] = useState<Record<string, { feedback: string; quote: string }>>({});
  const [activePrior, setActivePrior] = useState<{ feedback: string; quote: string } | null>(null);

  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const turnPollRefs = useRef<Map<number, ReturnType<typeof setTimeout>>>(new Map());
  const disposedRef = useRef(false);
  const [needsConsent, setNeedsConsent] = useState(false);
  const [pendingOfflineCount, setPendingOfflineCount] = useState(0);
  const [offlineSyncMsg, setOfflineSyncMsg] = useState('');

  const [take, setTake] = useState<Blob | null>(null);
  const [recordingId, setRecordingId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [micMode, setMicMode] = useState<MicMode>('idle');
  const stopRequestRef = useRef<(() => void) | null>(null);

  const [stepMode, setStepMode] = useState(false);
  const [subtitleMode, setSubtitleMode] = useState<SubtitleModeUi>('en');
  const [revealedTurns, setRevealedTurns] = useState<Record<number, boolean>>({});
  const [playRate, setPlayRate] = useState<PlaybackRate>(1);
  const [autoPlaying, setAutoPlaying] = useState(false);
  const autoPlayAbort = useRef(false);
  const [convCursor, setConvCursor] = useState(0);
  const [meetingFinished, setMeetingFinished] = useState(false);
  const [turnReviews, setTurnReviews] = useState<Record<number, TurnReview>>({});
  const [pending, setPending] = useState(false);
  const [stepWaitingNext, setStepWaitingNext] = useState<number | null>(null);

  const ttsUrls = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ttsLoadingKey, setTtsLoadingKey] = useState<string | null>(null);
  const [ttsErrorKey, setTtsErrorKey] = useState<string | null>(null);
  const [playingKey, setPlayingKey] = useState<string | null>(null);

  const pushUrl = useCallback((
    nextView: WorkspaceView,
    opts?: { role?: string; level?: string; scenarioId?: string | null; attemptId?: string | null; taskIndex?: number; legacyOverride?: boolean },
  ) => {
    if (typeof window === 'undefined') return;
    const target = buildRouteUrl({
      view: nextView,
      role: opts?.role ?? role,
      level: opts?.level ?? level,
      scenarioId: opts?.scenarioId !== undefined ? opts.scenarioId : selected?.id,
      attemptId: opts?.attemptId !== undefined ? opts.attemptId : attemptId,
      taskIndex: opts?.taskIndex !== undefined ? opts.taskIndex : taskIndex,
      iaLegacy: opts?.legacyOverride ?? iaLegacy,
    });
    const current = window.location.pathname + window.location.search;
    if (current !== target) {
      window.history.pushState({ view: nextView, role: opts?.role ?? role, level: opts?.level ?? level }, '', target);
    }
  }, [role, level, selected, attemptId, taskIndex, iaLegacy]);

  const clearTurnPolls = useCallback(() => {
    for (const timer of turnPollRefs.current.values()) clearTimeout(timer);
    turnPollRefs.current.clear();
  }, []);

  const stopAudio = useCallback(() => {
    autoPlayAbort.current = true;
    setAutoPlaying(false);
    if (audioRef.current) audioRef.current.pause();
    setPlayingKey(null);
  }, []);

  const persistWorkplacePatch = useCallback(async (patch: Partial<WorkplaceNamespace>) => {
    if (!account) return;
    try {
      const res = await requestJSON<{ revision?: number; error?: string }>('/api/workplace/state', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify({ revision: revision.current, workplace: patch }),
      });
      if (res.response.ok && typeof res.data.revision === 'number') {
        revision.current = res.data.revision;
      } else if (!res.response.ok && res.response.status >= 400) {
        setError(friendlyHttpError(res.response.status, res.data, res.response.type));
      }
    } catch { /* offline tolerated */ }
  }, [account]);

  const persistProfilePatch = useCallback(async (patch: {
    roleLens?: RoleLens | null;
    startLevel?: Level | null;
    zhMode?: 'all' | 'tap' | 'off' | null;
    playbackRate?: PlaybackRate;
    weeklyMinutes?: number | null;
    onboardedAt?: number | null;
  }) => {
    if (!account) return;
    setProfileSaving(true);
    setProfileNotice('');
    try {
      const res = await requestJSON<{ profile?: WorkplaceProfileData; error?: string; message?: string }>('/api/workplace/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify(patch),
      });
      if (res.response.ok && res.data.profile) {
        setProfile(res.data.profile);
        setSubtitleMode(zhModeToSubtitleMode(res.data.profile.zhMode));
        setPlayRate(res.data.profile.playbackRate);
        setProfileNotice('已保存你的个人偏好。');
      } else if (!res.response.ok && res.response.status !== 404) {
        setProfileNotice(friendlyHttpError(res.response.status, res.data, res.response.type));
      }
    } catch {
      setProfileNotice('偏好同步失败，将在网络恢复后重试。');
    } finally {
      setProfileSaving(false);
    }
  }, [account]);

  const setRole = useCallback((nextRole: string) => {
    setRoleState(nextRole);
    writeStoredRole(nextRole);
    pushUrl(view === 'today' ? 'today' : 'library', { role: nextRole, level, scenarioId: null });
  }, [level, view, pushUrl]);

  const setLevel = useCallback((nextLevel: string) => {
    setLevelState(nextLevel);
    pushUrl(view === 'today' ? 'today' : 'library', { role, level: nextLevel, scenarioId: null });
  }, [role, view, pushUrl]);

  const load = useCallback(async () => {
    setError('');
    const parsedUrl = parseBrowserLocation();
    const initialLevel = parsedUrl.level ?? 'all';
    setLevelState(initialLevel);
    if (parsedUrl.iaLegacy) setIaLegacy(true);

    const [state, cat, profRes] = await Promise.all([
      requestJSON<{ account: string; revision: number; state?: { workplace?: WorkplaceNamespace } | null; error?: string; message?: string }>('/api/state'),
      requestJSON<{ scenarios: WorkplaceScenario[]; error?: string; message?: string }>('/api/workplace/catalog'),
      requestJSON<{ profile?: WorkplaceProfileData; iaMode?: string; error?: string }>('/api/workplace/profile').catch(() => null),
    ]);

    let wp: WorkplaceNamespace | undefined;
    if (state.response.ok) {
      setAccount(state.data.account);
      revision.current = state.data.revision ?? 0;
      wp = state.data.state?.workplace;
    } else if (state.response.type === 'opaqueredirect' || state.response.status === 401 || state.response.status === 403 || state.response.status === 428 || state.response.status >= 500) {
      setError(friendlyHttpError(state.response.status, state.data, state.response.type));
      setLoaded(true);
      return;
    }

    let serverProfile = DEFAULT_PROFILE;
    let legacyFromServer = false;
    if (profRes && profRes.response.ok && profRes.data.profile) {
      serverProfile = profRes.data.profile;
      setProfile(serverProfile);
      setSubtitleMode(zhModeToSubtitleMode(serverProfile.zhMode));
      setPlayRate(serverProfile.playbackRate);
      if (profRes.data.iaMode === 'legacy') {
        legacyFromServer = true;
        setIaLegacy(true);
      }
    }

    const effectiveLegacy = Boolean(parsedUrl.iaLegacy || legacyFromServer);
    const initialRole = parsedUrl.role
      ?? serverProfile.roleLens
      ?? (wp?.profile?.role && VALID_ROLES.has(wp.profile.role) ? wp.profile.role : undefined)
      ?? readStoredRole();
    setRoleState(initialRole);

    const serverRecent = wp?.recentAttempts && Array.isArray(wp.recentAttempts)
      ? wp.recentAttempts
      : wp?.lastAttempt ? [wp.lastAttempt] : [];
    const localRecent = readJsonStorage<RecentAttempt[]>(HISTORY_STORAGE_KEY, []);
    const combinedRecent = [...serverRecent, ...localRecent].reduce<RecentAttempt[]>((acc, item) => {
      if (!item?.scenarioId) return acc;
      if (item.attemptId && acc.some(x => x.attemptId === item.attemptId)) return acc;
      if (!item.attemptId && acc.some(x => x.scenarioId === item.scenarioId && x.at === item.at)) return acc;
      return [...acc, item];
    }, []).slice(0, 24);
    setRecentAttempts(combinedRecent);

    const serverPhrases = Array.isArray(wp?.phrasebook) ? wp!.phrasebook : [];
    const localPhrases = readJsonStorage<PhrasebookEntry[]>(PHRASEBOOK_STORAGE_KEY, []);
    const offlinePhrases = await readOfflinePhrasebook().catch(() => []);
    const mergedPhrases = [...serverPhrases, ...localPhrases, ...offlinePhrases].reduce<PhrasebookEntry[]>((acc, p) => {
      if (!p?.id || acc.some(x => x.id === p.id)) return acc;
      return [...acc, p];
    }, []).slice(0, 80);
    setPhrasebook(mergedPhrases);
    void cachePhrasebookOffline(mergedPhrases);
    listPendingAudio(state.response.ok ? state.data.account : undefined)
      .then(list => { if (!disposedRef.current) setPendingOfflineCount(list.length); })
      .catch(() => {});

    const serverReadiness = Array.isArray(wp?.readiness) ? wp!.readiness : [];
    const localReadiness = readJsonStorage<ReadinessEntry[]>(READINESS_STORAGE_KEY, []);
    const mergedReadiness = [...serverReadiness, ...localReadiness].reduce<ReadinessEntry[]>((acc, r) => {
      if (!r?.attemptId || acc.some(x => x.attemptId === r.attemptId)) return acc;
      return [...acc, r];
    }, []).slice(0, 120);
    setReadinessList(mergedReadiness);

    const serverFlags = Array.isArray(wp?.asrFlags) ? wp!.asrFlags : [];
    const localFlags = readJsonStorage<AsrFlagEntry[]>(ASR_FLAG_STORAGE_KEY, []);
    setAsrFlags([...serverFlags, ...localFlags].reduce<AsrFlagEntry[]>((acc, f) => {
      if (!f?.attemptId || acc.some(x => x.attemptId === f.attemptId)) return acc;
      return [...acc, f];
    }, []).slice(0, 50));

    if (cat.response.type === 'opaqueredirect' || cat.response.status === 401 || cat.response.status === 403) {
      if (cat.response.status === 403) setLocked(true);
      setError(friendlyHttpError(cat.response.status, cat.data, cat.response.type));
      setLoaded(true);
      return;
    }

    if (cat.response.ok) {
      const byId = new Map<string, WorkplaceScenario>();
      for (const s of cat.data.scenarios ?? []) {
        const cur = byId.get(s.id);
        if (!cur || s.version.localeCompare(cur.version, undefined, { numeric: true }) > 0) byId.set(s.id, s);
      }
      const list = [...byId.values()];
      setScenarios(list);
      try {
        const wkRes = await requestJSON<{ assignments?: WeeklyAssignment[] }>(
          `/api/workplace/assignments?weekKey=${encodeURIComponent(weekKey)}`,
        );
        if (wkRes.response.ok && Array.isArray(wkRes.data.assignments)) {
          setWeeklyAssignments(wkRes.data.assignments);
        }
      } catch { /* optional */ }

      const targetScId = parsedUrl.scenarioId || initialScenarioId;
      if (targetScId) {
        const hit = list.find(s => s.id === targetScId);
        if (hit) {
          setSelected(hit);
          const feedbackAttempt = parsedUrl.view === 'feedback' || initialRoute === 'feedback'
            ? (parsedUrl.attemptId || initialAttemptId || '') : '';
          if (feedbackAttempt) {
            // A feedback deep link carries ?scenario=... for the header; it
            // must still land on the review-progress/feedback surface, not the
            // scenario hub. Without this, a pending review opened from history
            // silently shows the scenario page and hides its progress.
            setAttemptId(feedbackAttempt);
            setView('feedback');
          } else if (parsedUrl.view === 'quickprep' || initialRoute === 'quickprep') {
            const si = hit.tasks.findIndex(t => t.kind === 'spoken-turn');
            setTaskIndex(si >= 0 ? si : 0);
            setView('quickprep');
          } else if (parsedUrl.view === 'practice' || initialRoute === 'practice') {
            setTaskIndex(parsedUrl.taskIndex ?? 0);
            setView('practice');
          } else {
            const wi = hit.tasks.findIndex(t => t.kind === 'written-artifact');
            setTaskIndex(wi >= 0 ? wi : 0);
            setView('scenario');
          }
        }
      } else if (parsedUrl.view === 'feedback' && (parsedUrl.attemptId || initialAttemptId)) {
        const targetAtt = parsedUrl.attemptId || initialAttemptId || '';
        setAttemptId(targetAtt);
        setView('feedback');
      } else if (parsedUrl.view) {
        setView(parsedUrl.view);
      } else if (effectiveLegacy && initialRoute === 'today') {
        setView('library');
      } else {
        setView(initialRoute);
      }
    } else {
      setError(friendlyHttpError(cat.response.status, cat.data, cat.response.type));
    }
    setLoaded(true);
  }, [weekKey, initialRoute, initialScenarioId, initialAttemptId]);

  useEffect(() => {
    disposedRef.current = false;
    void load();
    return () => {
      disposedRef.current = true;
      if (pollRef.current) clearTimeout(pollRef.current);
      clearTurnPolls();
      autoPlayAbort.current = true;
      audioRef.current?.pause();
    };
  }, [load, clearTurnPolls]);

  // Browser Back / Forward filter and view synchronization.
  useEffect(() => {
    const onPop = () => {
      const next = parseBrowserLocation();
      if (next.role !== undefined) setRoleState(next.role);
      else setRoleState('all');
      if (next.level !== undefined) setLevelState(next.level);
      else setLevelState('all');
      if (next.scenarioId) {
        const hit = scenarios.find(s => s.id === next.scenarioId);
        if (hit) setSelected(hit);
      } else if (next.view === 'today' || next.view === 'library' || next.view === 'phrasebook' || next.view === 'progress' || next.view === 'settings') {
        setSelected(null);
      }
      if (next.taskIndex !== undefined) setTaskIndex(next.taskIndex);
      if (next.attemptId) setAttemptId(next.attemptId);
      if (next.view) setView(next.view);
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, [scenarios]);

  const recordCriteriaOntoHistory = useCallback((id: string, feedbackText: string, criteriaList: string[]) => {
    const parsed = parseWorkplaceFeedback(feedbackText, criteriaList);
    if (!parsed.structured || !parsed.criteria.length) return;
    const summary = {
      observed: parsed.criteria.filter(c => c.state === 'observed').length,
      partial: parsed.criteria.filter(c => c.state === 'partial').length,
      unobserved: parsed.criteria.filter(c => c.state === 'unobserved').length,
    };
    setRecentAttempts(prev => {
      const updated = prev.map(r => (r.attemptId === id ? { ...r, criteriaSummary: summary } : r));
      writeJsonStorage(HISTORY_STORAGE_KEY, updated);
      return updated;
    });
  }, []);

  const poll = useCallback(async (id: string, criteriaForSummary: string[] = []) => {
    if (disposedRef.current) return;
    const res = await requestJSON<FeedbackApiResp>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
    if (disposedRef.current) return;
    if (res.response.ok) {
      setTaskState(res.data.state);
      setTaskError(res.data.lastError ?? null);
      setTaskStageName(res.data.stage ?? null);
      setTaskKindName(res.data.kind ?? null);
      if (res.data.recordingId) setFeedbackRecordingId(res.data.recordingId);
      if (res.data.feedback?.length) {
        setFeedback(res.data.feedback);
        recordCriteriaOntoHistory(id, res.data.feedback[0].feedback, criteriaForSummary);
        setView('feedback');
        return;
      }
      if (res.data.state === 'needs_attention' || res.data.state === 'failed') return;
    } else if (res.response.status === 401 || res.response.status === 403 || res.response.type === 'opaqueredirect') {
      setError(friendlyHttpError(res.response.status, null, res.response.type));
      return;
    }
    if (!disposedRef.current) {
      pollRef.current = setTimeout(() => void poll(id, criteriaForSummary), 2500);
    }
  }, [recordCriteriaOntoHistory]);

  // If landed directly on /workplace/feedback/[attemptId], trigger fetch/poll on mount.
  useEffect(() => {
    if (view === 'feedback' && attemptId && feedback.length === 0 && !Object.keys(turnReviews).length) {
      void poll(attemptId, selected?.successCriteria ?? []);
    }
  }, [view, attemptId, feedback.length, turnReviews, poll, selected]);

  const refreshReviewStatus = useCallback(async () => {
    try {
      const res = await requestJSON<{
        executor: 'local' | 'cloud' | 'hybrid' | 'none'; online: boolean; providerArrears?: boolean; queued: number; retrying: number; running: number; etaSeconds: number | null;
      }>('/api/workplace/review-status', { cache: 'no-store' });
      if (res.response.ok) setReviewStatus(res.data);
    } catch { /* advisory */ }
  }, []);

  useEffect(() => {
    if (view !== 'practice' && view !== 'feedback' && view !== 'quickprep') return;
    if (view === 'feedback' && feedback.length > 0) return;
    void refreshReviewStatus();
    if (view === 'feedback' && taskState !== 'needs_attention' && taskState !== 'failed') {
      const t = setInterval(() => { void refreshReviewStatus(); }, 5000);
      return () => clearInterval(t);
    }
  }, [view, taskState, feedback.length, refreshReviewStatus]);

  const reviewStatusLine = (() => {
    if (!reviewStatus) return '';
    if (reviewStatus.executor === 'none') return '评审服务未配置，录音已为你保留。';
    if (reviewStatus.providerArrears) return '评审模型账户欠费，录音已保留；结清账单后重新提交即可。';
    if (!reviewStatus.online) return '评审服务离线，录音已保留；服务恢复后会自动处理。';
    const eta = reviewStatus.etaSeconds;
    const etaText = eta === null ? '预计时间待定' : eta <= 60 ? '预计 1 分钟内' : `预计约 ${Math.ceil(eta / 60)} 分钟`;
    const retryText = reviewStatus.retrying > 0 ? `（含 ${reviewStatus.retrying} 项重试等待）` : '';
    return `评审服务在线 · 排队 ${reviewStatus.queued} 项${retryText} · ${etaText}`;
  })();

  const resetVoice = useCallback(() => {
    setTake(null); setRecordingId(''); setUploadError(''); setUploading(false); setPending(false);
  }, []);

  const uploadTake = useCallback((blob: Blob) => {
    if (!selected) return;
    const t = selected.tasks[taskIndex];
    setRecordingId(''); setUploadError(''); setUploading(true); setNeedsConsent(false);
    const turnIdx = (t?.kind === 'conversation' || t?.kind === 'meeting') ? convCursor : undefined;
    uploadWorkplaceTake(blob, account, selected.id, turnIdx)
      .then(id => { setRecordingId(id); setUploading(false); })
      .catch(async e => {
        const msg = e instanceof Error ? e.message : String(e);
        if (msg === 'consent_required') {
          setNeedsConsent(true);
          setUploadError('请先确认最新版语音数据处理条款，再上传本段录音。');
          setUploading(false);
          return;
        }
        const saved = await enqueuePendingAudio({
          id: 'offline-' + crypto.randomUUID(),
          account,
          scenarioId: selected.id,
          ...(turnIdx !== undefined ? { turnIndex: turnIdx } : {}),
          blob,
        }).catch(() => false);
        if (saved) {
          setPendingOfflineCount(n => n + 1);
          setUploadError('当前网络不稳定或离线，录音已暂存到本机离线队列，联网后可一键重传。');
        } else {
          setUploadError(msg);
        }
        setUploading(false);
      });
  }, [selected, taskIndex, convCursor, account]);

  const flushOfflineAudio = useCallback(async () => {
    if (!account) return;
    const queued = await listPendingAudio(account).catch(() => []);
    if (!queued.length) { setPendingOfflineCount(0); return; }
    let uploaded = 0;
    for (const item of queued) {
      try {
        const blob = new Blob([item.bytes], { type: item.mimeType || 'audio/webm' });
        const recId = await uploadWorkplaceTake(blob, account, item.scenarioId, item.turnIndex);
        await removePendingAudio(item.id);
        uploaded += 1;
        if (selected?.id === item.scenarioId && !recordingId) setRecordingId(recId);
      } catch { /* stop on next failure */ break; }
    }
    const left = await listPendingAudio(account).catch(() => []);
    setPendingOfflineCount(left.length);
    if (uploaded > 0) setOfflineSyncMsg(`已自动补传 ${uploaded} 条离线暂存录音。`);
  }, [account, selected, recordingId]);

  useEffect(() => {
    const onOnline = () => { void flushOfflineAudio(); };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [flushOfflineAudio]);

  const playAudioUrl = useCallback(async (key: string, fetcher: () => Promise<Blob>): Promise<boolean> => {
    if (audioRef.current) audioRef.current.pause();
    if (playingKey === key) { setPlayingKey(null); return false; }
    let url = ttsUrls.current.get(key);
    if (!url) {
      setTtsLoadingKey(key); setTtsErrorKey(null);
      try {
        const blob = await fetcher();
        url = URL.createObjectURL(blob);
        ttsUrls.current.set(key, url);
      } catch {
        setTtsErrorKey(key);
        setTtsLoadingKey(null);
        return false;
      }
      setTtsLoadingKey(null);
    }
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = url;
    audio.playbackRate = playRate;
    return new Promise<boolean>(resolve => {
      audio.onended = () => { setPlayingKey(null); resolve(true); };
      audio.onerror = () => { setPlayingKey(null); setTtsErrorKey(key); resolve(false); };
      audio.play().then(() => setPlayingKey(key)).catch(() => { setTtsErrorKey(key); resolve(false); });
    });
  }, [playingKey, playRate]);

  const playSay = useCallback(async (i: number) => {
    if (!selected) return;
    autoPlayAbort.current = true;
    setAutoPlaying(false);
    const key = `say:${selected.id}:${selected.version}:${taskIndex}:${i}`;
    await playAudioUrl(key, () => fetchMeetingTts(account, selected.id, selected.version, taskIndex, i));
  }, [selected, taskIndex, account, playAudioUrl]);

  const toggleAutoPlayMeeting = useCallback(async () => {
    if (!selected) return;
    const t = selected.tasks[taskIndex];
    if (t?.kind !== 'meeting') return;
    if (autoPlaying) { stopAudio(); return; }
    const visibleLimit = meetingFinished ? t.turns.length : convCursor + 1;
    const sayIndices = t.turns.slice(0, visibleLimit).map((x, i) => (x.kind === 'say' ? i : -1)).filter(i => i >= 0);
    if (!sayIndices.length) return;
    autoPlayAbort.current = false;
    setAutoPlaying(true);
    for (const idx of sayIndices) {
      if (autoPlayAbort.current) break;
      const key = `say:${selected.id}:${selected.version}:${taskIndex}:${idx}`;
      const ok = await playAudioUrl(key, () => fetchMeetingTts(account, selected.id, selected.version, taskIndex, idx));
      if (!ok || autoPlayAbort.current) break;
    }
    setAutoPlaying(false);
  }, [selected, taskIndex, autoPlaying, stopAudio, meetingFinished, convCursor, playAudioUrl, account]);

  const playItemTts = useCallback(async (kind: 'phrase' | 'collocation' | 'register', index: number, rung?: 'direct' | 'softened' | 'diplomatic') => {
    if (!selected) return;
    const key = `item:${selected.id}:${selected.version}:${kind}:${index}:${rung ?? ''}`;
    await playAudioUrl(key, () => fetchWorkplaceItemTts(account, selected.id, selected.version, kind, index, rung));
  }, [selected, account, playAudioUrl]);

  const togglePhraseSave = useCallback((en: string, zh: string, rung?: 'direct' | 'softened' | 'diplomatic') => {
    if (!selected) return;
    const id = phraseKey(selected.id, en, rung);
    const exists = phrasebook.some(p => p.id === id);
    const next = exists
      ? phrasebook.filter(p => p.id !== id)
      : [{
          id, en, zh,
          scenarioId: selected.id,
          surface: selected.surface,
          roleLens: selected.roleLens,
          ...(rung ? { rung } : {}),
          savedAt: new Date().toISOString(),
        }, ...phrasebook].slice(0, 80);
    setPhrasebook(next);
    writeJsonStorage(PHRASEBOOK_STORAGE_KEY, next);
    void persistWorkplacePatch({ phrasebook: next });
  }, [selected, phrasebook, persistWorkplacePatch]);

  const removePhraseById = useCallback((id: string) => {
    const next = phrasebook.filter(p => p.id !== id);
    setPhrasebook(next);
    writeJsonStorage(PHRASEBOOK_STORAGE_KEY, next);
    void cachePhrasebookOffline(next);
    void persistWorkplacePatch({ phrasebook: next });
  }, [phrasebook, persistWorkplacePatch]);

  const markPhraseReviewed = useCallback((id: string) => {
    const next = phrasebook.map(p => (p.id === id ? { ...p, ...nextPhraseReviewFields(p.reviewStep) } : p));
    setPhrasebook(next);
    writeJsonStorage(PHRASEBOOK_STORAGE_KEY, next);
    void cachePhrasebookOffline(next);
    void persistWorkplacePatch({ phrasebook: next });
  }, [phrasebook, persistWorkplacePatch]);

  const copyText = useCallback(async (key: string, textVal: string) => {
    try {
      await navigator.clipboard?.writeText(textVal);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(k => (k === key ? '' : k)), 1500);
    } catch { /* ignore */ }
  }, []);

  const saveReadiness = useCallback((targetAttemptId: string, levelVal: ReadinessLevel) => {
    if (!selected) return;
    const entry: ReadinessEntry = {
      attemptId: targetAttemptId,
      scenarioId: selected.id,
      surface: selected.surface,
      roleLens: selected.roleLens,
      level: levelVal,
      at: new Date().toISOString(),
    };
    const next = [entry, ...readinessList.filter(r => r.attemptId !== targetAttemptId)].slice(0, 120);
    setReadinessList(next);
    writeJsonStorage(READINESS_STORAGE_KEY, next);
    setStateNotice(`已记录本次主观信心自评：${levelVal === 'ready' ? '明天可以直接用' : levelVal === 'with_notes' ? '带小抄可用' : '还需再练'}（非客观能力评分）`);
    void persistWorkplacePatch({ readiness: next });
  }, [selected, readinessList, persistWorkplacePatch]);

  const saveAsrFlag = useCallback((targetAttemptId: string, note: string) => {
    if (!selected) return;
    const entry: AsrFlagEntry = { attemptId: targetAttemptId, scenarioId: selected.id, note, at: new Date().toISOString() };
    const next = [entry, ...asrFlags.filter(f => f.attemptId !== targetAttemptId)].slice(0, 50);
    setAsrFlags(next);
    writeJsonStorage(ASR_FLAG_STORAGE_KEY, next);
    void persistWorkplacePatch({ asrFlags: next });
  }, [selected, asrFlags, persistWorkplacePatch]);

  const pollTurnReview = useCallback((id: string, turnIdx: number, recId: string, waitInStepMode: boolean, criteriaForSummary: string[]) => {
    const tick = async () => {
      if (disposedRef.current) return;
      const res = await requestJSON<FeedbackApiResp>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
      if (disposedRef.current) return;
      if (res.response.ok) {
        const ready = Boolean(res.data.feedback?.length);
        const f = ready ? res.data.feedback[0] : undefined;
        const failed = res.data.state === 'needs_attention' || res.data.state === 'failed';
        if (ready && f) recordCriteriaOntoHistory(id, f.feedback, criteriaForSummary);
        setTurnReviews(prev => ({
          ...prev,
          [turnIdx]: {
            turnIndex: turnIdx,
            attemptId: id,
            recordingId: res.data.recordingId ?? recId,
            analysisJson: f?.analysisJson ?? prev[turnIdx]?.analysisJson ?? null,
            state: ready ? 'done' : res.data.state,
            stage: res.data.stage ?? null,
            kind: res.data.kind ?? 'speaking',
            feedback: f?.feedback ?? prev[turnIdx]?.feedback,
            evidence: f?.evidence ?? prev[turnIdx]?.evidence,
            error: failed ? '本回合评审未能完成，可重新录制提交。' : undefined,
          },
        }));
        if (ready || failed) {
          turnPollRefs.current.delete(turnIdx);
          if (waitInStepMode) {
            setPending(false);
            if (ready) { resetVoice(); setStepWaitingNext(turnIdx); }
            else { setError('本回合评审未能完成，可重新录制提交。'); }
          }
          return;
        }
      }
      if (!disposedRef.current) {
        const t = setTimeout(() => void tick(), 2500);
        turnPollRefs.current.set(turnIdx, t);
      }
    };
    void tick();
  }, [resetVoice, recordCriteriaOntoHistory]);

  const advanceAfterTurn = useCallback((turnIdx: number) => {
    const t = selected?.tasks[taskIndex];
    if (!t || (t.kind !== 'conversation' && t.kind !== 'meeting')) return;
    const next = t.kind === 'conversation'
      ? t.turns.findIndex((x, i) => i > turnIdx && x.kind === 'learner')
      : t.turns.findIndex((x, i) => i > turnIdx && x.kind === 'act');
    setStepWaitingNext(null);
    if (next >= 0) setConvCursor(next);
    else { setConvCursor(t.turns.length - 1); setMeetingFinished(true); }
  }, [selected, taskIndex]);

  const hasCustomInput = Boolean(customTopic.trim() || customGoal.trim() || customRisk.trim());
  const customCheck = useMemo(
    () => (hasCustomInput
      ? validateCustomContext({
          topic: customTopic,
          goal: customGoal,
          ...(customRisk.trim() ? { riskOrAsk: customRisk } : {}),
        })
      : null),
    [hasCustomInput, customTopic, customGoal, customRisk],
  );
  const clearCustomContext = useCallback(() => {
    setCustomTopic(''); setCustomGoal(''); setCustomRisk('');
  }, []);

  const pinScenarioToWeek = useCallback(async (s: WorkplaceScenario) => {
    if (weeklyBusy) return;
    if (weeklyAssignments.some(a => a.scenarioId === s.id)) {
      setWeeklyNotice(`「${WORKPLACE_SURFACE_ZH[s.surface] ?? s.surface}」已在本周排练包中。`);
      return;
    }
    setWeeklyBusy(true); setWeeklyNotice('');
    try {
      const res = await requestJSON<{ assigned?: boolean; error?: string; message?: string }>('/api/workplace/assignments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify({ scenarioId: s.id, scenarioVersion: s.version, weekKey }),
      });
      if (res.response.ok) {
        const entry: WeeklyAssignment = { scenarioId: s.id, scenarioVersion: s.version, weekKey, assignedAt: new Date().toISOString() };
        setWeeklyAssignments(prev => (prev.some(a => a.scenarioId === s.id) ? prev : [...prev, entry]));
        setWeeklyNotice(`已加入本周（${weekKey}）排练包：${WORKPLACE_SURFACE_ZH[s.surface] ?? s.surface}`);
      } else {
        setWeeklyNotice(friendlyHttpError(res.response.status, res.data, res.response.type));
      }
    } catch { setWeeklyNotice('网络异常，未能加入本周排练包。'); }
    finally { setWeeklyBusy(false); }
  }, [weeklyBusy, weeklyAssignments, account, weekKey]);

  const submit = useCallback(async () => {
    if (!selected) return;
    const t = selected.tasks[taskIndex];
    if (!t || pending) return;
    const isScripted = t.kind === 'conversation' || t.kind === 'meeting';
    const isSpoken = t.kind === 'spoken-turn' || isScripted;
    if (isSpoken && !recordingId) return;
    if (!isSpoken && !response.trim()) return;
    if (hasCustomInput && customCheck && !customCheck.ok) { setError(customCheck.message); return; }

    let customPayload: CustomMeetingContext | undefined;
    if (customCheck?.ok) customPayload = customCheck.value;

    setBusy(true); setError(''); setStateNotice('');
    const priorKey = `${selected.id}:${taskIndex}`;
    const currentPrior = priorByTask[priorKey] ?? null;
    setActivePrior(currentPrior);

    const submittedTurn = convCursor;
    const submittedRecId = recordingId;
    const submissionKey = crypto.randomUUID();
    const attemptAt = new Date().toISOString();
    const baseEntry: RecentAttempt = {
      scenarioId: selected.id, surface: selected.surface, roleLens: selected.roleLens, taskIndex,
      ...(isScripted ? { turnIndex: submittedTurn } : {}), at: attemptAt,
    };
    const nextRecent = [baseEntry, ...recentAttempts].slice(0, 24);
    const nextNamespace: WorkplaceNamespace = {
      profile: { role: role !== 'all' ? role : selected.roleLens },
      lastAttempt: baseEntry, recentAttempts: nextRecent, phrasebook, readiness: readinessList, asrFlags,
    };

    const res = await requestJSON<{ revision?: number; attemptId?: string; error?: string; message?: string }>('/api/workplace/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
      body: JSON.stringify({
        revision: revision.current, workplace: nextNamespace, submissionKey,
        scenarioId: selected.id, scenarioVersion: selected.version, taskIndex,
        ...(isScripted ? { turnIndex: submittedTurn } : {}),
        ...(isSpoken ? { recordingId: submittedRecId } : { response: response.trim() }),
        ...(customPayload ? { customContext: customPayload } : {}),
      }),
    });
    setBusy(false);

    if (!res.response.ok || !res.data.attemptId) {
      setError(friendlyHttpError(res.response.status, res.data, res.response.type));
      return;
    }

    if (typeof res.data.revision === 'number') revision.current = res.data.revision;
    setLastSubmittedCustom(Boolean(customPayload));

    const updatedRecent = [{ ...baseEntry, attemptId: res.data.attemptId }, ...recentAttempts].slice(0, 24);
    setRecentAttempts(updatedRecent);
    writeJsonStorage(HISTORY_STORAGE_KEY, updatedRecent);

    setAttemptId(res.data.attemptId);
    setTaskState('queued'); setTaskError(null); setTaskStageName('read_input'); setTaskKindName(isSpoken ? 'speaking' : 'text');

    if (isScripted) {
      setTurnReviews(prev => ({
        ...prev,
        [submittedTurn]: { turnIndex: submittedTurn, attemptId: res.data.attemptId!, recordingId: submittedRecId, state: 'queued', stage: 'read_input', kind: 'speaking' },
      }));
      if (stepMode) {
        setPending(true);
        pollTurnReview(res.data.attemptId, submittedTurn, submittedRecId, true, selected.successCriteria);
      } else {
        resetVoice();
        advanceAfterTurn(submittedTurn);
        pollTurnReview(res.data.attemptId, submittedTurn, submittedRecId, false, selected.successCriteria);
      }
      return;
    }

    setFeedbackRecordingId(isSpoken ? recordingId : null);
    setFeedback([]);
    setView('feedback');
    pushUrl('feedback', { attemptId: res.data.attemptId, scenarioId: selected.id });
    if (pollRef.current) clearTimeout(pollRef.current);
    pollRef.current = setTimeout(() => void poll(res.data.attemptId!, selected.successCriteria), 300);
  }, [selected, taskIndex, pending, recordingId, response, hasCustomInput, customCheck, priorByTask, convCursor, recentAttempts, role, phrasebook, readinessList, asrFlags, account, stepMode, pollTurnReview, resetVoice, advanceAfterTurn, pushUrl, poll]);

  const openScenario = useCallback((s: WorkplaceScenario) => {
    clearTurnPolls(); stopAudio();
    if (pollRef.current) clearTimeout(pollRef.current);
    setSelected(s);
    const wi = s.tasks.findIndex(t => t.kind === 'written-artifact');
    setTaskIndex(wi >= 0 ? wi : 0);
    setFeedback([]); setTurnReviews({}); setActivePrior(null);
    setFirstDraft(''); setFirstDraftFeedback(''); setStateNotice(''); setWeeklyNotice(''); setError('');
    setView('scenario');
    pushUrl('scenario', { scenarioId: s.id, taskIndex: wi >= 0 ? wi : 0 });
  }, [clearTurnPolls, stopAudio, pushUrl]);

  const openQuickPrep = useCallback((s: WorkplaceScenario) => {
    clearTurnPolls(); stopAudio();
    if (pollRef.current) clearTimeout(pollRef.current);
    setSelected(s);
    const si = s.tasks.findIndex(t => t.kind === 'spoken-turn');
    setTaskIndex(si >= 0 ? si : 0);
    setResponse(''); setFeedback([]); setTurnReviews({}); setActivePrior(null);
    setError(''); setStateNotice(''); resetVoice();
    setView('quickprep');
    pushUrl('quickprep', { scenarioId: s.id });
  }, [clearTurnPolls, stopAudio, resetVoice, pushUrl]);

  const startTask = useCallback((i: number) => {
    clearTurnPolls(); stopAudio();
    const t = selected?.tasks[i];
    const firstTurn = t?.kind === 'conversation'
      ? Math.max(0, t.turns.findIndex(x => x.kind === 'learner'))
      : t?.kind === 'meeting'
        ? Math.max(0, t.turns.findIndex(x => x.kind === 'act'))
        : 0;
    setTaskIndex(i); setResponse(''); setFirstDraft(''); setFirstDraftFeedback('');
    setConvCursor(firstTurn); setMeetingFinished(false); setTurnReviews({});
    setPending(false); setStepWaitingNext(null); setStepMode(false);
    setRevealedTurns({}); setStateNotice(''); setError(''); resetVoice();
    setView('practice');
    pushUrl('practice', { scenarioId: selected?.id, taskIndex: i });
  }, [clearTurnPolls, stopAudio, selected, resetVoice, pushUrl]);

  const startRetryWithCompare = useCallback(() => {
    if (!selected) return;
    const latestFb = feedback[0]?.feedback ?? '';
    const parsed = parseWorkplaceFeedback(latestFb, selected.successCriteria);
    const priorObj = { feedback: latestFb, quote: parsed.quote };
    setPriorByTask(prev => ({ ...prev, [`${selected.id}:${taskIndex}`]: priorObj }));
    setActivePrior(priorObj);
    const curTask = selected.tasks[taskIndex];
    if (curTask?.kind === 'written-artifact') {
      setFirstDraft(response); setFirstDraftFeedback(latestFb);
    } else {
      setFirstDraft(''); setFirstDraftFeedback(''); resetVoice();
    }
    setFeedback([]); setError(''); setStateNotice('');
    setView('practice');
    pushUrl('practice', { scenarioId: selected.id, taskIndex });
  }, [selected, taskIndex, feedback, response, resetVoice, pushUrl]);

  const openRecentFeedback = useCallback((item: RecentAttempt) => {
    const sc = scenarios.find(s => s.id === item.scenarioId);
    if (!sc) return;
    clearTurnPolls(); stopAudio();
    if (pollRef.current) clearTimeout(pollRef.current);
    setSelected(sc);
    setTaskIndex(item.taskIndex ?? 0);
    setStateNotice('');
    if (item.attemptId) {
      setAttemptId(item.attemptId); setFeedback([]); setTurnReviews({});
      setFeedbackRecordingId(null); setTaskState('queued'); setTaskError(null);
      setView('feedback');
      pushUrl('feedback', { attemptId: item.attemptId, scenarioId: sc.id });
      void poll(item.attemptId, sc.successCriteria);
    } else {
      openScenario(sc);
    }
  }, [scenarios, clearTurnPolls, stopAudio, poll, openScenario, pushUrl]);

  const goTopView = useCallback((target: 'today' | 'library' | 'phrasebook' | 'progress' | 'settings') => {
    stopAudio();
    setError('');
    setView(target);
    pushUrl(target, { scenarioId: null });
  }, [stopAudio, pushUrl]);

  const practicedSet = useMemo(() => new Set(recentAttempts.map(r => r.scenarioId)), [recentAttempts]);
  const recommendedWeekly = useMemo(
    () => recommendWeeklyPack(scenarios, role, practicedSet, profile.startLevel),
    [scenarios, role, practicedSet, profile.startLevel],
  );
  const heroScenario = useMemo(() => {
    if (profile.startLevel === 'starter') {
      const st = scenarios.find(s => s.level === 'starter' && (role === 'all' || s.roleLens === role) && !practicedSet.has(s.id))
        ?? scenarios.find(s => s.level === 'starter' && (role === 'all' || s.roleLens === role))
        ?? scenarios.find(s => s.level === 'starter');
      if (st) return st;
    }
    return recommendedWeekly[0] ?? scenarios[0] ?? null;
  }, [scenarios, profile.startLevel, role, practicedSet, recommendedWeekly]);

  const progressSummary = useMemo(
    () => summarizeWorkplaceProgress({ recentAttempts, phrasebook, readiness: readinessList }),
    [recentAttempts, phrasebook, readinessList],
  );

  const task: WorkplaceTask | undefined = selected?.tasks[taskIndex];
  const totalScriptedTurns = task && (task.kind === 'conversation' || task.kind === 'meeting')
    ? task.turns.filter(t => (task.kind === 'conversation' ? t.kind === 'learner' : t.kind === 'act')).length
    : 0;
  const sortedTurnReviews = Object.values(turnReviews).sort((a, b) => a.turnIndex - b.turnIndex);
  const readyTurnCount = sortedTurnReviews.filter(r => Boolean(r.feedback)).length;
  const activeAttemptId = attemptId || sortedTurnReviews[sortedTurnReviews.length - 1]?.attemptId || '';
  const activeReadiness = activeAttemptId ? readinessList.find(r => r.attemptId === activeAttemptId) : undefined;
  const activeAsrFlag = activeAttemptId ? asrFlags.find(f => f.attemptId === activeAttemptId) : undefined;

  const showQuiz = profile.onboardedAt === null && !quizDismissed && scenarios.length > 0 && view === 'today';

  if (!loaded) return <div className="wp"><div className="lock">正在同步工作区…</div></div>;
  if (locked) {
    return (
      <div className="wp">
        <div className="lock">
          {error || '职场英语模块当前未向此账号开放。'}
          <div className="btnrow" style={{ justifyContent: 'center', marginTop: 14 }}>
            <a className="btn ghost" href="/">返回工作台首页</a>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="wp">
      <div className="wp-topbar">
        <div className="crumb">
          <a href="/">← Bandroom</a>
          {view !== 'today' && view !== 'library' && (
            <> / <a onClick={() => goTopView(iaLegacy ? 'library' : 'today')}>{iaLegacy ? '场景库' : '今日排练'}</a></>
          )}
          {selected && (view === 'practice' || view === 'feedback' || view === 'quickprep') && (
            <> / <a onClick={() => { stopAudio(); setView('scenario'); pushUrl('scenario', { scenarioId: selected.id }); }}>{WORKPLACE_SURFACE_ZH[selected.surface] ?? selected.surface}</a></>
          )}
        </div>
        {profile.startLevel && (
          <span className="pill">当前角色：{WORKPLACE_ROLE_CHIPS.find(c => c.key === (profile.roleLens ?? role))?.label ?? '全部'}</span>
        )}
      </div>

      {error && view !== 'practice' && (
        <div className="ctx-warn" role="alert" style={{ marginBottom: 14 }}>
          <span>⚠ {error}</span>
          <details style={{ marginTop: 6, fontSize: 12 }}>
            <summary style={{ cursor: 'pointer' }}>报告问题（仅复制故障原因与追踪号，不含邮箱与原文）</summary>
            <code style={{ display: 'block', marginTop: 4 }}>{JSON.stringify({ reason: error, view, requestId: 'wp-' + String(Date.now()).slice(-8) })}</code>
          </details>
        </div>
      )}
      {pendingOfflineCount > 0 && (
        <div className="note" role="status" style={{ marginBottom: 12 }}>
          <span>📦 你有 {pendingOfflineCount} 段录音暂存于本机离线队列。</span>
          <button type="button" className="btn ghost sm" style={{ marginLeft: 8 }} onClick={() => void flushOfflineAudio()}>立即重传离线录音</button>
        </div>
      )}
      {offlineSyncMsg && <div className="ctx-ok" role="status" style={{ marginBottom: 12 }}>✓ {offlineSyncMsg}</div>}
      {needsConsent && account && (
        <div style={{ marginBottom: 14 }}>
          <ConsentDisclosurePanel compact account={account} onConsented={() => { setNeedsConsent(false); if (take) uploadTake(take); }} />
        </div>
      )}

      {(view === 'today' || view === 'library' || view === 'phrasebook' || view === 'progress' || view === 'settings') && (
        <>
          <h1>IT 职场英语实战排练</h1>
          <p className="sub">聚焦每日真实英语协作与沟通任务 · 无虚假水平打分 · 直接练出敢说可复制的话术</p>
          <div className="wp-nav" role="tablist" aria-label="职场英语导航">
            {!iaLegacy && (
              <button type="button" role="tab" aria-selected={view === 'today'}
                className={`rchip${view === 'today' ? ' on' : ''}`}
                onClick={() => goTopView('today')}>🎯 今日推荐</button>
            )}
            <button type="button" role="tab" aria-selected={view === 'library'}
              className={`rchip${view === 'library' ? ' on' : ''}`}
              onClick={() => goTopView('library')}>📚 场景库</button>
            <button type="button" role="tab" aria-selected={view === 'phrasebook'}
              className={`rchip${view === 'phrasebook' ? ' on' : ''}`}
              onClick={() => goTopView('phrasebook')}>📌 上会句库（{phrasebook.length}）</button>
            <button type="button" role="tab" aria-selected={view === 'progress'}
              className={`rchip${view === 'progress' ? ' on' : ''}`}
              onClick={() => goTopView('progress')}>📊 成长与复盘（{progressSummary.totalAttempts}）</button>
            <button type="button" role="tab" aria-selected={view === 'settings'}
              className={`rchip${view === 'settings' ? ' on' : ''}`}
              onClick={() => goTopView('settings')}>⚙ 偏好设置</button>
          </div>
        </>
      )}

      {view === 'today' && (
        <TodayView
          scenarios={scenarios}
          profile={profile}
          role={role}
          practicedSet={practicedSet}
          recentAttempts={recentAttempts}
          duePhrases={phrasebook.filter(p => isPhraseDue(p))}
          weeklyAssignments={weeklyAssignments}
          recommendedWeekly={recommendedWeekly}
          heroScenario={heroScenario}
          showQuiz={showQuiz}
          quizBusy={profileSaving}
          onSaveQuiz={async vals => {
            setRoleState(vals.roleLens);
            writeStoredRole(vals.roleLens);
            await persistProfilePatch({
              roleLens: vals.roleLens,
              startLevel: vals.startLevel,
              weeklyMinutes: vals.weeklyMinutes,
              onboardedAt: Date.now(),
            });
            setQuizDismissed(true);
          }}
          onDismissQuiz={() => setQuizDismissed(true)}
          onOpenScenario={openScenario}
          onOpenQuickPrep={openQuickPrep}
          onOpenLibrary={() => goTopView('library')}
          onOpenPhrasebook={() => goTopView('phrasebook')}
          onOpenProgress={() => goTopView('progress')}
          onResumeAttempt={openRecentFeedback}
          onMarkPhraseReviewed={markPhraseReviewed}
        />
      )}

      {view === 'library' && (
        <LibraryView
          scenarios={scenarios}
          role={role}
          level={level}
          practicedSet={practicedSet}
          onSetRole={setRole}
          onSetLevel={setLevel}
          onOpenScenario={openScenario}
          onOpenQuickPrep={openQuickPrep}
        />
      )}

      {view === 'phrasebook' && (
        <PhrasebookView
          phrasebook={phrasebook}
          scenarios={scenarios}
          copiedKey={copiedKey}
          onCopyText={copyText}
          onOpenScenario={openScenario}
          onRemovePhrase={removePhraseById}
          onMarkReviewed={markPhraseReviewed}
        />
      )}

      {view === 'progress' && (
        <ProgressView
          progressSummary={progressSummary}
          recentAttempts={recentAttempts}
          readinessList={readinessList}
          scenarios={scenarios}
          role={role}
          practicedSet={practicedSet}
          onOpenScenario={openScenario}
          onOpenRecentFeedback={openRecentFeedback}
        />
      )}

      {view === 'settings' && (
        <SettingsView
          account={account}
          profile={profile}
          subtitleMode={subtitleMode}
          playRate={playRate}
          saving={profileSaving}
          notice={profileNotice}
          onSaveProfile={persistProfilePatch}
          onSubtitleChange={next => {
            setSubtitleMode(next);
            void persistProfilePatch({ zhMode: subtitleModeToZhMode(next) });
          }}
          onPlayRateChange={rate => {
            setPlayRate(rate);
            if (audioRef.current) audioRef.current.playbackRate = rate;
            void persistProfilePatch({ playbackRate: rate });
          }}
          onRetakeQuiz={() => {
            setQuizDismissed(false);
            setProfile(p => ({ ...p, onboardedAt: null }));
            goTopView('today');
          }}
        />
      )}

      {view === 'scenario' && selected && (
        <ScenarioView
          scenario={selected}
          weeklyBusy={weeklyBusy}
          weeklyNotice={weeklyNotice}
          pinnedWeekly={weeklyAssignments.some(a => a.scenarioId === selected.id)}
          savedPhraseIds={new Set(phrasebook.map(p => p.id))}
          copiedKey={copiedKey}
          playingKey={playingKey}
          ttsLoadingKey={ttsLoadingKey}
          phraseKey={phraseKey}
          onPlayItemTts={playItemTts}
          onTogglePhraseSave={togglePhraseSave}
          onCopyText={copyText}
          onOpenQuickPrep={() => openQuickPrep(selected)}
          onPinWeekly={() => pinScenarioToWeek(selected)}
          onStartTask={startTask}
        />
      )}

      {view === 'quickprep' && selected && (
        <QuickPrepView
          scenario={selected}
          taskIndex={taskIndex}
          account={account}
          customTopic={customTopic}
          customGoal={customGoal}
          customRisk={customRisk}
          customBlocked={Boolean(hasCustomInput && customCheck && !customCheck.ok)}
          customErrorMsg={customCheck && !customCheck.ok ? customCheck.message : undefined}
          onChangeTopic={setCustomTopic}
          onChangeGoal={setCustomGoal}
          onChangeRisk={setCustomRisk}
          onClearCustom={clearCustomContext}
          take={take}
          onTake={b => { setTake(b); uploadTake(b); }}
          onDiscardTake={() => { setTake(null); setRecordingId(''); setUploadError(''); }}
          stopRequestRef={stopRequestRef}
          recordingId={recordingId}
          uploading={uploading}
          uploadError={uploadError}
          busy={busy}
          pending={pending}
          reviewStatusLine={reviewStatusLine}
          savedPhraseIds={new Set(phrasebook.map(p => p.id))}
          copiedKey={copiedKey}
          playingKey={playingKey}
          ttsLoadingKey={ttsLoadingKey}
          phraseKey={phraseKey}
          onPlayItemTts={playItemTts}
          onTogglePhraseSave={togglePhraseSave}
          onCopyText={copyText}
          onUploadVoice={async () => { if (take) uploadTake(take); }}
          onSubmitSpoken={submit}
          onSwitchFullScenario={() => { setView('scenario'); pushUrl('scenario', { scenarioId: selected.id }); }}
          onBackHome={() => goTopView('today')}
        />
      )}

      {view === 'practice' && selected && task && (
        <PracticeView
          scenario={selected}
          task={task}
          taskIndex={taskIndex}
          response={response}
          firstDraft={firstDraft}
          firstDraftFeedback={firstDraftFeedback}
          customTopic={customTopic}
          customGoal={customGoal}
          customRisk={customRisk}
          customBlocked={Boolean(hasCustomInput && customCheck && !customCheck.ok)}
          customErrorMsg={customCheck && !customCheck.ok ? customCheck.message : undefined}
          onChangeTopic={setCustomTopic}
          onChangeGoal={setCustomGoal}
          onChangeRisk={setCustomRisk}
          onClearCustom={clearCustomContext}
          onChangeResponse={setResponse}
          take={take}
          onTake={b => { setTake(b); uploadTake(b); }}
          onDiscardTake={() => { setTake(null); setRecordingId(''); setUploadError(''); }}
          onRetryUpload={() => { if (take) uploadTake(take); }}
          recordingId={recordingId}
          uploading={uploading}
          uploadError={uploadError}
          micMode={micMode}
          onMicMode={setMicMode}
          stopRequestRef={stopRequestRef}
          stepMode={stepMode}
          onStepMode={setStepMode}
          subtitleMode={subtitleMode}
          onSubtitleMode={m => {
            setSubtitleMode(m);
            void persistProfilePatch({ zhMode: subtitleModeToZhMode(m) });
          }}
          playRate={playRate}
          onPlayRate={r => {
            setPlayRate(r);
            if (audioRef.current) audioRef.current.playbackRate = r;
            void persistProfilePatch({ playbackRate: r });
          }}
          autoPlaying={autoPlaying}
          onToggleAutoPlay={toggleAutoPlayMeeting}
          revealedTurns={revealedTurns}
          onToggleRevealTurn={idx => setRevealedTurns(prev => ({ ...prev, [idx]: !prev[idx] }))}
          playingKey={playingKey}
          ttsLoadingKey={ttsLoadingKey}
          ttsErrorKey={ttsErrorKey}
          onPlaySay={playSay}
          convCursor={convCursor}
          meetingFinished={meetingFinished}
          stepWaitingNext={stepWaitingNext}
          turnReviews={turnReviews}
          sortedTurnReviews={sortedTurnReviews}
          readyTurnCount={readyTurnCount}
          totalScriptedTurns={totalScriptedTurns}
          onAdvanceAfterTurn={advanceAfterTurn}
          onRestartTask={() => startTask(taskIndex)}
          onGoFeedback={() => { setView('feedback'); pushUrl('feedback', { attemptId: activeAttemptId, scenarioId: selected.id }); }}
          onBackScenario={() => { setView('scenario'); pushUrl('scenario', { scenarioId: selected.id }); }}
          reviewStatusLine={reviewStatusLine}
          error={error}
          busy={busy}
          pending={pending}
          onSubmit={submit}
        />
      )}

      {view === 'feedback' && (
        <FeedbackView
          scenario={selected}
          task={task}
          lastSubmittedCustom={lastSubmittedCustom}
          sortedTurnReviews={sortedTurnReviews}
          readyTurnCount={readyTurnCount}
          feedback={feedback}
          feedbackRecordingId={feedbackRecordingId}
          taskState={taskState}
          taskError={taskError}
          taskStageName={taskStageName}
          taskKindName={taskKindName}
          reviewStatusLine={reviewStatusLine}
          activeAttemptId={activeAttemptId}
          activePrior={activePrior}
          activeReadiness={activeReadiness}
          activeAsrFlag={activeAsrFlag}
          asrFlags={asrFlags}
          stateNotice={stateNotice}
          onFlagAsr={saveAsrFlag}
          onSaveReadiness={saveReadiness}
          onRetryWithCompare={startRetryWithCompare}
          onRestartScripted={() => startTask(taskIndex)}
          onRetryMcq={() => { setResponse(''); setView('practice'); if (selected) pushUrl('practice', { scenarioId: selected.id, taskIndex }); }}
          onGoProgress={() => goTopView('progress')}
          onGoLibrary={() => goTopView('library')}
        />
      )}
    </div>
  );
}

export default function WorkplaceWorkspace(props: {
  initialRoute?: WorkspaceView;
  initialScenarioId?: string;
  initialAttemptId?: string;
}) {
  return (
    <AuthGate surface="workspace">
      <WorkplaceInner {...props} />
    </AuthGate>
  );
}
