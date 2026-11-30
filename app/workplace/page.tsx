'use client';
// V2 workplace track — second functional track alongside IELTS prep.
// Targets technical engineers' day-to-day communication. This surface is
// additive: the IELTS studio is untouched. It wires the real workplace APIs
// (catalog → scenario → attempt → feedback). The writing genre path is fully
// wired end-to-end; spoken-turn audio upload integration follows (the backend
// already accepts recordingId).
import { useCallback, useEffect, useRef, useState } from 'react';
import { requestJSON } from '../request-json';
import SessionRecorder, { type MicMode } from '../speaking-recorder';
import { uploadWorkplaceTake } from './recording-client';
import { fetchMeetingTts } from './tts-client';
import type { WorkplaceScenario, WorkplaceTask } from '@/lib/workplace/scenario';
import './workplace.css';

const TIERS: { label: string; cls: string; surfaces: string[] }[] = [
  { label: '每日高频', cls: 'daily', surfaces: ['standup', 'code-review', 'debug-help', 'async-message'] },
  { label: '高频', cls: 'freq', surfaces: ['requirement-clarify', 'triage', 'kickoff', 'test-case-review', 'weekly-sync', 'design-critique'] },
  { label: '次要 · 低频', cls: 'low', surfaces: ['demo', 'interview', 'postmortem', 'retro'] },
];
const SURFACE_ZH: Record<string, string> = {
  standup: '每日站会', 'code-review': 'Code Review 评论', 'debug-help': '求助 Debugging',
  'async-message': '异步消息', 'requirement-clarify': '需求澄清 / 评审', triage: 'Triage / 报 Bug',
  kickoff: '项目动员会', 'test-case-review': '用例评审', 'weekly-sync': '周会', retro: '总结会 / Retro',
  demo: 'Feature Demo', interview: '技术面试', postmortem: 'Incident Postmortem', 'design-critique': '设计评审',
};
const ROLE_ZH: Record<string, string> = {
  fullstack: '全栈工程师', architect: '架构师', qa: '测试工程', pm: '产品经理', designer: 'UI 设计师',
  frontend: '前端工程师', backend: '后端工程师', devops: 'DevOps 工程师',
  'project-manager': '项目经理', 'product-manager': '产品经理',
};
// Owner decision 2026-11-30: the seven directly switchable role lenses.
const ROLE_SWITCH: { key: string; label: string }[] = [
  { key: 'all', label: '全部' },
  { key: 'frontend', label: '前端' },
  { key: 'backend', label: '后端' },
  { key: 'fullstack', label: '全栈' },
  { key: 'qa', label: '测试' },
  { key: 'devops', label: 'DevOps' },
  { key: 'project-manager', label: '项目经理' },
  { key: 'product-manager', label: '产品经理' },
];

type Feedback = { id: string; feedback: string; evidence: string; createdAt: string };
type View = 'map' | 'scenario' | 'practice' | 'feedback';

// Difficulty gradient (design review P1-B): foundation → working → advanced.
const LEVELS: { key: string; label: string }[] = [
  { key: 'all', label: '全部难度' },
  { key: 'foundation', label: '入门' },
  { key: 'working', label: '进阶' },
  { key: 'advanced', label: '高阶' },
];
const LEVEL_ZH: Record<string, string> = { foundation: '入门', working: '进阶', advanced: '高阶' };

// Spoken learning ladder (design review P0-B, 2026-11-30): 学短语 → 独白排练 →
// 会议实战. Tasks are organised by ladder stage instead of parallel mode buttons;
// conversation is repositioned as the meeting's Q&A drill sub-mode (问答强化),
// and written-artifact is the async output lane of the 用 stage.
type Stage = 'learn' | 'rehearse' | 'use';
const STAGES: { key: Stage; no: string; title: string; desc: string }[] = [
  { key: 'learn', no: '①', title: '学 · 短语与语气', desc: '先把目标短语和语气三档读熟，再做理解自测。' },
  { key: 'rehearse', no: '②', title: '练 · 独白排练 → 问答强化', desc: '独自把这句话练顺，再用会议问答预演顶住追问。' },
  { key: 'use', no: '③', title: '用 · 会议模拟与异步输出', desc: '在完整会议流程里用上练过的句子；写作是同一能力的异步输出。' },
];
function taskStage(t: WorkplaceTask): Stage {
  if (t.kind === 'clarify-mcq') return 'learn';
  if (t.kind === 'spoken-turn' || t.kind === 'conversation') return 'rehearse';
  return 'use';
}
function packStages(s: WorkplaceScenario): Stage[] {
  const has = new Set(s.tasks.map(taskStage));
  return STAGES.filter(st => st.key === 'learn' || has.has(st.key)).map(st => st.key);
}

export default function Workplace() {
  const [account, setAccount] = useState('');
  const revision = useRef(0);
  const [scenarios, setScenarios] = useState<WorkplaceScenario[]>([]);
  const [role, setRole] = useState('all');
  const [level, setLevel] = useState('all');
  const [locked, setLocked] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState('');
  const [view, setView] = useState<View>('map');
  const [selected, setSelected] = useState<WorkplaceScenario | null>(null);
  const [taskIndex, setTaskIndex] = useState(0);
  const [response, setResponse] = useState('');
  const [busy, setBusy] = useState(false);
  const [attemptId, setAttemptId] = useState('');
  const [taskState, setTaskState] = useState('');
  const [feedback, setFeedback] = useState<Feedback[]>([]);
  const pollRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Voice channel (spoken-turn): take → purpose-bound upload → recordingId.
  const [take, setTake] = useState<Blob | null>(null);
  const [recordingId, setRecordingId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [micMode, setMicMode] = useState<MicMode>('idle');
  const stopRequestRef = useRef<(() => void) | null>(null);
  // Conversation simulation: cursor over script turns + per-turn feedback.
  const [convCursor, setConvCursor] = useState(0);
  const [convFeedback, setConvFeedback] = useState<{ turnIndex: number; feedback: string; evidence: string }[]>([]);
  // True from submit click until the scripted turn is reviewed and advances —
  // keeps the button locked and shows status across the whole async cycle.
  const [pending, setPending] = useState(false);
  // TTS playback of scripted meeting turns (object URLs cached per turn).
  const ttsUrls = useRef<Map<string, string>>(new Map());
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [ttsLoading, setTtsLoading] = useState<number | null>(null);
  const [ttsError, setTtsError] = useState<number | null>(null);
  const [playing, setPlaying] = useState<number | null>(null);

  const load = useCallback(async () => {
    setError('');
    const state = await requestJSON<{ account: string; revision: number }>('/api/state');
    if (state.response.ok) { setAccount(state.data.account); revision.current = state.data.revision ?? 0; }
    const cat = await requestJSON<{ scenarios: WorkplaceScenario[]; error?: string }>('/api/workplace/catalog');
    if (cat.response.status === 403) { setLocked(true); setLoaded(true); return; }
    if (cat.response.ok) {
      // Published (id,version) rows are immutable; show the latest version per id.
      const byId = new Map<string, WorkplaceScenario>();
      for (const s of cat.data.scenarios ?? []) {
        const cur = byId.get(s.id);
        if (!cur || s.version.localeCompare(cur.version, undefined, { numeric: true }) > 0) byId.set(s.id, s);
      }
      setScenarios([...byId.values()]);
    }
    else setError(cat.data?.error ?? 'catalog_load_failed');
    setLoaded(true);
  }, []);

  useEffect(() => { load(); return () => { if (pollRef.current) clearTimeout(pollRef.current); }; }, [load]);

  const poll = useCallback(async (id: string) => {
    const res = await requestJSON<{ state: string; feedback: Feedback[] }>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
    if (res.response.ok) {
      setTaskState(res.data.state);
      if (res.data.feedback?.length) { setFeedback(res.data.feedback); setView('feedback'); return; }
      if (res.data.state === 'needs_attention' || res.data.state === 'failed') return;
    }
    pollRef.current = setTimeout(() => poll(id), 2500);
  }, []);

  const resetVoice = useCallback(() => {
    setTake(null); setRecordingId(''); setUploadError(''); setUploading(false); setPending(false);
  }, []);

  const uploadTake = useCallback((blob: Blob) => {
    if (!selected) return;
    const t = selected.tasks[taskIndex];
    setRecordingId(''); setUploadError(''); setUploading(true);
    uploadWorkplaceTake(blob, account, selected.id, (t?.kind === 'conversation' || t?.kind === 'meeting') ? convCursor : undefined)
      .then(id => { setRecordingId(id); setUploading(false); })
      .catch(e => { setUploadError(e instanceof Error ? e.message : String(e)); setUploading(false); });
  }, [selected, taskIndex, convCursor, account]);

  const playSay = useCallback(async (i: number) => {
    if (!selected) return;
    if (audioRef.current) audioRef.current.pause();
    if (playing === i) { setPlaying(null); return; }
    const cacheKey = `${selected.id}:${selected.version}:${taskIndex}:${i}`;
    let url = ttsUrls.current.get(cacheKey);
    if (!url) {
      setTtsLoading(i); setTtsError(null);
      try {
        const blob = await fetchMeetingTts(account, selected.id, selected.version, taskIndex, i);
        url = URL.createObjectURL(blob);
        ttsUrls.current.set(cacheKey, url);
      } catch { setTtsError(i); setTtsLoading(null); return; }
      setTtsLoading(null);
    }
    const audio = audioRef.current ?? new Audio();
    audioRef.current = audio;
    audio.src = url;
    audio.onended = () => setPlaying(null);
    try { await audio.play(); setPlaying(i); } catch { setTtsError(i); }
  }, [selected, taskIndex, playing, account]);

  // Conversation polling: on feedback, bank the turn result and advance the
  // script cursor to the next learner turn; after the last turn, show summary.
  const pollConv = useCallback((id: string, turnIdx: number) => {
    const tick = async () => {
      const res = await requestJSON<{ state: string; feedback: Feedback[] }>(`/api/workplace/feedback?attemptId=${encodeURIComponent(id)}`);
      if (res.response.ok) {
        setTaskState(res.data.state);
        if (res.data.feedback?.length) {
          const f = res.data.feedback[0];
          setConvFeedback(prev => [...prev, { turnIndex: turnIdx, feedback: f.feedback, evidence: f.evidence }]);
          const t = selected?.tasks[taskIndex];
          resetVoice();
          const next = t?.kind === 'conversation' ? t.turns.findIndex((x, i) => i > turnIdx && x.kind === 'learner')
            : t?.kind === 'meeting' ? t.turns.findIndex((x, i) => i > turnIdx && x.kind === 'act') : -1;
          if (next >= 0) { setConvCursor(next); setTaskState(''); setAttemptId(''); }
          else setView('feedback');
          setPending(false);
          return;
        }
        if (res.data.state === 'needs_attention' || res.data.state === 'failed') {
          setPending(false); setError('本回合评审未能完成，可重新录制提交。'); return;
        }
      }
      pollRef.current = setTimeout(tick, 2500);
    };
    void tick();
  }, [selected, taskIndex, resetVoice]);

  const submit = useCallback(async () => {
    if (!selected || pending) return;
    const t = selected.tasks[taskIndex];
    const isScripted = t?.kind === 'conversation' || t?.kind === 'meeting';
    const isSpoken = t?.kind === 'spoken-turn' || isScripted;
    if (isSpoken && !recordingId) return;
    if (isScripted) setPending(true);
    setBusy(true); setError('');
    const submissionKey = crypto.randomUUID();
    const body = {
      revision: revision.current,
      workplace: { lastAttempt: { scenarioId: selected.id, taskIndex, at: new Date().toISOString() } },
      submissionKey, scenarioId: selected.id, scenarioVersion: selected.version, taskIndex,
      response: isSpoken ? '' : response,
      ...(isSpoken ? { recordingId } : {}),
      ...(isScripted ? { turnIndex: convCursor } : {}),
    };
    const res = await requestJSON<{ attemptId: string; revision: number; error?: string }>('/api/workplace/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.response.ok) {
      revision.current = res.data.revision;
      setAttemptId(res.data.attemptId); setTaskState('queued'); setFeedback([]);
      if (isScripted) pollConv(res.data.attemptId, convCursor);
      else { setPending(false); setView('feedback'); poll(res.data.attemptId); }
    } else { setPending(false); setError(res.data?.error ?? 'submit_failed'); }
  }, [selected, taskIndex, response, recordingId, convCursor, account, poll, pollConv, pending]);

  const startTask = (i: number) => {
    const t = selected?.tasks[i];
    setTaskIndex(i); setResponse(''); resetVoice();
    setConvFeedback([]);
    setConvCursor(t?.kind === 'conversation' ? Math.max(0, t.turns.findIndex(x => x.kind === 'learner'))
      : t?.kind === 'meeting' ? Math.max(0, t.turns.findIndex(x => x.kind === 'act')) : 0);
    setView('practice');
  };

  const openScenario = (s: WorkplaceScenario) => {
    setSelected(s);
    const wi = s.tasks.findIndex(t => t.kind === 'written-artifact');
    setTaskIndex(wi >= 0 ? wi : 0);
    setResponse(''); resetVoice(); setView('scenario');
  };

  if (!loaded) return <div className="wp"><p className="sub">加载中…</p></div>;
  if (locked) return (
    <div className="wp"><div className="lock">
      <h1>职场英语轨道</h1>
      <p className="sub">面向技术工程师 · day-to-day communication</p>
      <p>🔒 此轨道尚未对当前账号开通（workplace entitlement）。请联系管理员开通后使用。</p>
      <p><a className="toplink" href="/">← 返回 IELTS 备考</a></p>
    </div></div>
  );

  const task: WorkplaceTask | undefined = selected?.tasks[taskIndex];
  const visible = scenarios.filter(s => (role === 'all' || s.roleLens === role) && (level === 'all' || s.level === level));

  return (
    <div className="wp">
      <p className="crumb"><a href="/">IELTS 备考</a> › <a onClick={() => setView('map')}>职场英语</a>{selected && view !== 'map' && <> › <span>{SURFACE_ZH[selected.surface] ?? selected.surface}</span></>}</p>

      {view === 'map' && <>
        <h1>职场英语 · 日常沟通排练</h1>
        <p className="sub">面向技术团队 · 练「明天就要用的那句话」· 切换角色 · 按发生频率排序</p>
        <div className="ladder" aria-label="口语学习阶梯">
          <span className="lad-step">① 学短语</span><span className="lad-arrow">→</span>
          <span className="lad-step">② 独白排练</span><span className="lad-arrow">→</span>
          <span className="lad-step">③ 会议实战</span>
          <span className="lad-note">问答强化是会议的问答子模式 · 写作是异步输出</span>
        </div>
        <div className="roles" role="tablist" aria-label="角色切换">
          {ROLE_SWITCH.map(r => <button key={r.key} role="tab" aria-selected={role === r.key}
            className={`rchip${role === r.key ? ' on' : ''}`} onClick={() => setRole(r.key)}>{r.label}</button>)}
        </div>
        <div className="roles levels" role="tablist" aria-label="难度筛选">
          {LEVELS.map(l => <button key={l.key} role="tab" aria-selected={level === l.key}
            className={`rchip lchip${level === l.key ? ' on' : ''}`} onClick={() => setLevel(l.key)}>{l.label}</button>)}
        </div>
        {error && <p className="note">错误：{error}</p>}
        {scenarios.length === 0 && <p className="note">尚无已发布的场景。管理员可通过 publish_scenario 发布「全栈 × 站会」等场景包。</p>}
        {scenarios.length > 0 && visible.length === 0 && <p className="note">当前角色 × 难度组合暂无已发布的场景包。切换其他角色、难度或「全部」查看。</p>}
        {TIERS.map(tier => {
          const items = visible.filter(s => tier.surfaces.includes(s.surface));
          if (!items.length) return null;
          return <div key={tier.label}>
            <div className="tier-h"><span className={`badge ${tier.cls}`}>{tier.label}</span></div>
            <div className="cards">
              {items.map(s => <button key={s.id + s.version} className="scard" onClick={() => openScenario(s)}>
                <span className="t">{SURFACE_ZH[s.surface] ?? s.surface}</span>
                <span className="d">{ROLE_ZH[s.roleLens] ?? s.roleLens} · {s.tasks.length} 个任务{s.level && <span className={`lv lv-${s.level}`}>{LEVEL_ZH[s.level] ?? s.level}</span>}</span>
                <span className="modes">
                  {packStages(s).map(st => <span key={st} className={`mode-badge stage-${st}`}>
                    {st === 'learn' ? '① 学短语' : st === 'rehearse'
                      ? `② 练 · ${s.tasks.some(t => t.kind === 'conversation') ? '独白+问答' : '独白'}`
                      : `③ 用 · ${[s.tasks.some(t => t.kind === 'meeting') && '会议', s.tasks.some(t => t.kind === 'written-artifact') && '写作'].filter(Boolean).join('+')}`}
                  </span>)}
                </span>
                <span className="pill">{s.version}</span>
              </button>)}
            </div>
          </div>;
        })}
      </>}

      {view === 'scenario' && selected && <>
        <h1>{SURFACE_ZH[selected.surface] ?? selected.surface}</h1>
        <p className="sub">{ROLE_ZH[selected.roleLens]}{selected.level && <> · <span className={`lv lv-${selected.level}`}>{LEVEL_ZH[selected.level] ?? selected.level}</span></>} · {selected.rubricRef}</p>
        <div className="panel">
          <p className="label">情境简报</p>
          <div className="situation"><div>{selected.situation.zh}</div><div className="en">{selected.situation.en}</div></div>
        </div>
        <div className="panel">
          <p className="label">任务成功标准（非 band）</p>
          <ul className="criteria">{selected.successCriteria.map((c, i) => <li key={i}><span className="box">✓</span>{c}</li>)}</ul>
        </div>
        {STAGES.map(st => {
          const entries = selected.tasks.map((t, i) => ({ t, i })).filter(x => taskStage(x.t) === st.key);
          if (st.key !== 'learn' && entries.length === 0) return null;
          return <div className="stage" key={st.key}>
            <div className="stage-h"><span className={`stage-no stage-${st.key}`}>{st.no}</span><b>{st.title}</b><span className="stage-desc">{st.desc}</span></div>
            {st.key === 'learn' && <>
              <div className="panel">
                <p className="label">目标短语库</p>
                {selected.phraseBank.map(([en, zh], i) => <div className="phrase" key={i}><b>{en}</b><span>{zh}</span></div>)}
              </div>
              {selected.collocations.length > 0 && <div className="panel">
                <p className="label">常用搭配</p>
                {selected.collocations.map(([en, zh], i) => <div className="phrase" key={i}><b>{en}</b><span>{zh}</span></div>)}
              </div>}
              {selected.registerLadders.length > 0 && <div className="panel">
                <p className="label">Register 阶梯 · 语气三档</p>
                {selected.registerLadders.map((l, i) => <div key={i}>
                  <div className="rung"><span className="step d">direct</span><span className="txt">{l.direct}</span></div>
                  <div className="rung"><span className="step s">softened</span><span className="txt">{l.softened}</span></div>
                  <div className="rung"><span className="step p">diplomatic</span><span className="txt">{l.diplomatic}</span></div>
                </div>)}
              </div>}
            </>}
            {entries.length > 0 && <div className="panel">
              <p className="label">{st.key === 'learn' ? '理解自测' : st.key === 'rehearse' ? '排练任务' : '实战任务'}</p>
              <div className="btnrow">
                {entries.map(({ t, i }) => t.kind === 'written-artifact'
                  ? <button key={i} className="btn" onClick={() => startTask(i)}>✍️ 异步写作 · {t.genre}</button>
                  : t.kind === 'spoken-turn'
                    ? <button key={i} className="btn" onClick={() => startTask(i)}>🎙 独白排练（{t.timeLimitSec}s）</button>
                    : t.kind === 'conversation'
                      ? <button key={i} className="btn" onClick={() => startTask(i)}>🎭 问答强化 · {t.title}（会议子模式）</button>
                      : t.kind === 'meeting'
                        ? <button key={i} className="btn" onClick={() => startTask(i)}>🏛 会议模拟 · {t.title}</button>
                        : <button key={i} className="btn ghost" onClick={() => startTask(i)}>📖 理解自测 · 澄清判断</button>)}
              </div>
            </div>}
          </div>;
        })}
      </>}

      {view === 'practice' && selected && task && <>
        <h1>练习 · {SURFACE_ZH[selected.surface]}</h1>
        <p className="sub">{task.kind === 'spoken-turn'
          ? '② 练 · 独白排练 → grounded 语音评审（T1 prosody + T3 self-listen · 无发音分数）'
          : task.kind === 'meeting' || task.kind === 'conversation'
            ? '剧本模拟 · 逐回合录音 → grounded 评审（无 band · 无虚假同事反应）'
            : task.kind === 'clarify-mcq'
              ? '① 学 · 理解自测 · 选出判断，教练对照正确答案讲解'
              : '③ 用 · 异步写作 · 复用现有写作二稿流程 · 提交后进入 grounded 管线'}</p>
        <div className="panel">
          {task.kind === 'clarify-mcq' && <>
            <p className="label">理解自测 · 澄清判断</p>
            <div className="template"><b>情境：</b>{task.prompt}</div>
            <div className="mcq" role="radiogroup" aria-label="选择最合适的判断">
              {task.choices.map((c, i) => <button key={i} role="radio" aria-checked={response === String(i)}
                className={`mcq-opt${response === String(i) ? ' on' : ''}`} onClick={() => setResponse(String(i))}>
                <span className="mcq-letter">{'ABC'[i]}</span><span>{c}</span>
              </button>)}
            </div>
          </>}
          {task.kind === 'written-artifact' && <>
            <p className="label">体裁：{task.genre}</p>
            <div className="template"><b>结构脚手架：</b>{task.structureHints.join(' → ')} · 目标 {task.wordRange[0]}–{task.wordRange[1]} 词</div>
            <textarea value={response} onChange={e => setResponse(e.target.value)} placeholder={task.brief} />
          </>}
          {(task.kind === 'spoken-turn' || task.kind === 'conversation' || task.kind === 'meeting') && (() => {
            const scripted = task.kind === 'conversation' || task.kind === 'meeting';
            const turn = scripted ? task.turns[convCursor] : null;
            const learner = turn && ((task.kind === 'conversation' && turn.kind === 'learner') || (task.kind === 'meeting' && turn.kind === 'act')) ? turn : null;
            const limit = learner ? learner.timeLimitSec : task.kind === 'spoken-turn' ? task.timeLimitSec : 30;
            const brief = learner ? learner.brief : task.kind === 'spoken-turn' ? task.brief : '';
            const moveZh: Record<string, string> = { open: '主持开场', update: '角色更新', question: '提问', answer: '回答', transition: '过渡', close: '收尾' };
            const actZh: Record<string, string> = { update: '你的更新', answer: '回答提问', ask: '你的提问' };
            const roleLabel = (key: string) => task.kind === 'meeting' ? (task.roles.find(r => r.key === key)?.label ?? key) : key;
            return <>
              {task.kind === 'conversation' && <>
                <p className="label">🎭 问答强化 · {task.title} · 会议模拟子模式</p>
                <div className="note">ⓘ 会议问答的专项预演：对手台词为剧本模拟（非真实同事反应）；反馈只评估你自己的输出。</div>
                <div className="conv">
                  {task.turns.slice(0, convCursor + 1).map((x, i) => x.kind === 'counterpart'
                    ? <div className="conv-bubble" key={i}>
                        <span className="conv-role"><span className="sim-badge">模拟</span>{task.roles.find(r => r.key === x.role)?.label ?? x.role}</span>
                        <span className="conv-en">{x.en}</span>
                        <span className="conv-zh">{x.zh}</span>
                      </div>
                    : i < convCursor
                      ? <div className="conv-mine" key={i}>🎙 你的回合 {convFeedback.filter(f => f.turnIndex === i).length ? '✓ 已评审' : ''}</div>
                      : null)}
                </div>
              </>}
              {task.kind === 'meeting' && <>
                <p className="label">🏛 {task.title} · 真实会议模拟</p>
                <div className="note">ⓘ {task.setting} · 参与者发言为剧本模拟（合成音色，非真人）；反馈只评估你自己的输出。</div>
                <div className="conv">
                  {task.turns.slice(0, convCursor + 1).map((x, i) => x.kind === 'say'
                    ? <div className={`conv-bubble${x.move === 'question' ? ' q' : ''}`} key={i} role="group" aria-label={`${roleLabel(x.role)} ${moveZh[x.move]}`}>
                        <span className="conv-role"><span className="sim-badge">模拟</span>{roleLabel(x.role)}<span className="move-tag">{moveZh[x.move]}</span>
                          {x.to && <> → {x.to === 'learner' ? '你' : roleLabel(x.to)}</>}
                          <button className="tts-btn" aria-pressed={playing === i} aria-label={`播放 ${roleLabel(x.role)} 的发言`}
                            disabled={ttsLoading === i} onClick={() => playSay(i)}>{ttsLoading === i ? '…' : playing === i ? '⏸' : '▶'}</button></span>
                        <span className="conv-en">{x.en}</span>
                        <span className="conv-zh">{x.zh}</span>
                        {ttsError === i && <span className="conv-zh">语音不可用，可读上方文本。</span>}
                      </div>
                    : i < convCursor && x.kind === 'act'
                      ? <div className="conv-mine" key={i}>🎙 {actZh[x.expect]} {convFeedback.filter(f => f.turnIndex === i).length ? '✓ 已评审' : ''}</div>
                      : null)}
                </div>
              </>}
              <p className="label">{task.kind === 'meeting' && learner?.kind === 'act'
                ? `${actZh[learner.expect]} · 限时 ${limit} 秒`
                : scripted ? `你的回合 · 限时 ${limit} 秒` : `独白排练 · 限时 ${limit} 秒`}</p>
              <div className="template"><b>任务：</b>{brief}{learner && <> · 焦点：{learner.focus.join(' / ')}</>}
                {task.kind === 'meeting' && learner?.kind === 'act' && learner.to && <> · 对象：{learner.to === 'learner' ? '你' : roleLabel(learner.to)}</>}</div>
              <SessionRecorder limit={limit} clip={take} disabled={busy || uploading || pending}
                heading="录下你的回合" stopRequestRef={stopRequestRef}
                onClip={blob => { setTake(blob); uploadTake(blob); }}
                onActive={setMicMode}
                onDiscard={() => { setTake(null); setRecordingId(''); setUploadError(''); }} />
              {uploading && <p className="note">录音上传中…</p>}
              {uploadError && <p className="note">上传失败：{uploadError}
                <button className="btn ghost" onClick={() => take && uploadTake(take)}>重试上传</button></p>}
              {recordingId && !uploading && !pending && <p className="note">录音已就绪 ✓（{recordingId.slice(0, 8)}…）</p>}
              {scripted && pending && <p className="note" role="status">{busy ? '正在提交录音…' : `🎧 教练正在评审本回合（${taskState || 'queued'}）· 完成后自动进入下一回合，请稍候`}</p>}
            </>;
          })()}
          {error && <p className="note">错误：{error}</p>}
          <div className="btnrow">
            <button className="btn"
              disabled={busy || pending || uploading || micMode === 'recording' || (task.kind === 'written-artifact' || task.kind === 'clarify-mcq' ? !response.trim() : !recordingId)}
              onClick={submit}>{pending ? '评审中…' : busy ? '提交中…' : task.kind === 'clarify-mcq' ? '提交选择并获取讲解 →' : task.kind === 'written-artifact' ? '提交并获取反馈 →' : '提交录音并获取反馈 →'}</button>
            <button className="btn ghost" onClick={() => setView('scenario')}>返回场景</button>
          </div>
        </div>
      </>}

      {view === 'feedback' && <>
        <h1>反馈 · {selected ? SURFACE_ZH[selected.surface] : ''}</h1>
        <p className="sub">任务型维度 · 引用你的原文 · 无 band · 无虚假发音分数</p>
        <p className="state">任务状态：{taskState || 'queued'}{attemptId && <> · attempt {attemptId.slice(0, 12)}…</>}</p>
        {selected && selected.successCriteria.length > 0 && <div className="panel">
          <p className="label">任务成功标准对照 · 教练逐条引用你的原文给出观察</p>
          <ul className="criteria">{selected.successCriteria.map((c, i) => <li key={i}><span className="box">✓</span>{c}</li>)}</ul>
        </div>}
        {feedback.length === 0 && convFeedback.length === 0 && <p className="note">教练正在评审（runner 经 /mcp 认领任务）。反馈生成后自动显示；每 2.5 秒轮询一次。</p>}
        {convFeedback.length > 0 && <>
          <p className="label">对话模拟 · 逐回合反馈（{convFeedback.length} 回合）</p>
          {convFeedback.map(f => <div className="panel" key={f.turnIndex}>
            <p className="label">回合 {f.turnIndex + 1}</p>
            <div className="feedback">{f.feedback}</div>
            {f.evidence && <div className="evidence">引用证据：{f.evidence}</div>}
          </div>)}
        </>}
        {feedback.map(f => <div className="panel" key={f.id}>
          <div className="feedback">{f.feedback}</div>
          {f.evidence && <div className="evidence">引用证据：{f.evidence}</div>}
        </div>)}
        <div className="note">ⓘ 本反馈只断言可测量、可引用的内容，不映射 IELTS band，不声称「达到某级职场英语水平」。口语沿用 T1 prosody + T3 self-listen（T2 已退役）。</div>
        <div className="btnrow">
          {task?.kind === 'spoken-turn'
            ? <button className="btn ghost" onClick={() => { resetVoice(); setView('practice'); }}>🎙 再录一版</button>
            : task?.kind === 'conversation' || task?.kind === 'meeting'
              ? <button className="btn ghost" onClick={() => startTask(taskIndex)}>🎭 再演一遍</button>
              : task?.kind === 'clarify-mcq'
                ? <button className="btn ghost" onClick={() => { setResponse(''); setView('practice'); }}>📖 再测一次</button>
                : <button className="btn ghost" onClick={() => setView('practice')}>✍️ 二稿改进</button>}
          <button className="btn ghost" onClick={() => setView('map')}>回到场景地图</button>
        </div>
      </>}
    </div>
  );
}
