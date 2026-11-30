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

export default function Workplace() {
  const [account, setAccount] = useState('');
  const revision = useRef(0);
  const [scenarios, setScenarios] = useState<WorkplaceScenario[]>([]);
  const [role, setRole] = useState('all');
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

  const load = useCallback(async () => {
    setError('');
    const state = await requestJSON<{ account: string; revision: number }>('/api/state');
    if (state.response.ok) { setAccount(state.data.account); revision.current = state.data.revision ?? 0; }
    const cat = await requestJSON<{ scenarios: WorkplaceScenario[]; error?: string }>('/api/workplace/catalog');
    if (cat.response.status === 403) { setLocked(true); setLoaded(true); return; }
    if (cat.response.ok) setScenarios(cat.data.scenarios ?? []);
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
    setTake(null); setRecordingId(''); setUploadError(''); setUploading(false);
  }, []);

  const uploadTake = useCallback((blob: Blob) => {
    if (!selected) return;
    setRecordingId(''); setUploadError(''); setUploading(true);
    uploadWorkplaceTake(blob, account, selected.id)
      .then(id => { setRecordingId(id); setUploading(false); })
      .catch(e => { setUploadError(e instanceof Error ? e.message : String(e)); setUploading(false); });
  }, [selected, account]);

  const submit = useCallback(async () => {
    if (!selected) return;
    const isSpoken = selected.tasks[taskIndex]?.kind === 'spoken-turn';
    if (isSpoken && !recordingId) return;
    setBusy(true); setError('');
    const submissionKey = crypto.randomUUID();
    const body = {
      revision: revision.current,
      workplace: { lastAttempt: { scenarioId: selected.id, taskIndex, at: new Date().toISOString() } },
      submissionKey, scenarioId: selected.id, scenarioVersion: selected.version, taskIndex,
      response: isSpoken ? '' : response,
      ...(isSpoken ? { recordingId } : {}),
    };
    const res = await requestJSON<{ attemptId: string; revision: number; error?: string }>('/api/workplace/attempt', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
      body: JSON.stringify(body),
    });
    setBusy(false);
    if (res.response.ok) {
      revision.current = res.data.revision;
      setAttemptId(res.data.attemptId); setTaskState('queued'); setView('feedback'); setFeedback([]);
      poll(res.data.attemptId);
    } else setError(res.data?.error ?? 'submit_failed');
  }, [selected, taskIndex, response, recordingId, account, poll]);

  const startTask = (i: number) => {
    setTaskIndex(i); setResponse(''); resetVoice(); setView('practice');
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
  const visible = role === 'all' ? scenarios : scenarios.filter(s => s.roleLens === role);

  return (
    <div className="wp">
      <p className="crumb"><a href="/">IELTS 备考</a> › <a onClick={() => setView('map')}>职场英语</a>{selected && view !== 'map' && <> › <span>{SURFACE_ZH[selected.surface] ?? selected.surface}</span></>}</p>

      {view === 'map' && <>
        <h1>职场英语 · 日常沟通排练</h1>
        <p className="sub">面向技术团队 · 练「明天就要用的那句话」· 切换角色 · 按发生频率排序</p>
        <div className="roles" role="tablist" aria-label="角色切换">
          {ROLE_SWITCH.map(r => <button key={r.key} role="tab" aria-selected={role === r.key}
            className={`rchip${role === r.key ? ' on' : ''}`} onClick={() => setRole(r.key)}>{r.label}</button>)}
        </div>
        {error && <p className="note">错误：{error}</p>}
        {scenarios.length === 0 && <p className="note">尚无已发布的场景。管理员可通过 publish_scenario 发布「全栈 × 站会」等场景包。</p>}
        {scenarios.length > 0 && visible.length === 0 && <p className="note">该角色暂无已发布的场景包。切换其他角色或「全部」查看。</p>}
        {TIERS.map(tier => {
          const items = visible.filter(s => tier.surfaces.includes(s.surface));
          if (!items.length) return null;
          return <div key={tier.label}>
            <div className="tier-h"><span className={`badge ${tier.cls}`}>{tier.label}</span></div>
            <div className="cards">
              {items.map(s => <button key={s.id + s.version} className="scard" onClick={() => openScenario(s)}>
                <span className="t">{SURFACE_ZH[s.surface] ?? s.surface}</span>
                <span className="d">{ROLE_ZH[s.roleLens] ?? s.roleLens} · {s.tasks.length} 个任务</span>
                <span className="pill">{s.version}</span>
              </button>)}
            </div>
          </div>;
        })}
      </>}

      {view === 'scenario' && selected && <>
        <h1>{SURFACE_ZH[selected.surface] ?? selected.surface}</h1>
        <p className="sub">{ROLE_ZH[selected.roleLens]} · {selected.rubricRef}</p>
        <div className="panel">
          <p className="label">情境简报</p>
          <div className="situation"><div>{selected.situation.zh}</div><div className="en">{selected.situation.en}</div></div>
        </div>
        <div className="panel">
          <p className="label">目标短语库</p>
          {selected.phraseBank.map(([en, zh], i) => <div className="phrase" key={i}><b>{en}</b><span>{zh}</span></div>)}
        </div>
        {selected.registerLadders.length > 0 && <div className="panel">
          <p className="label">Register 阶梯 · 语气三档</p>
          {selected.registerLadders.map((l, i) => <div key={i}>
            <div className="rung"><span className="step d">direct</span><span className="txt">{l.direct}</span></div>
            <div className="rung"><span className="step s">softened</span><span className="txt">{l.softened}</span></div>
            <div className="rung"><span className="step p">diplomatic</span><span className="txt">{l.diplomatic}</span></div>
          </div>)}
        </div>}
        <div className="panel">
          <p className="label">任务成功标准（非 band）</p>
          <ul className="criteria">{selected.successCriteria.map((c, i) => <li key={i}><span className="box">✓</span>{c}</li>)}</ul>
          <div className="btnrow">
            {selected.tasks.map((t, i) => t.kind === 'written-artifact'
              ? <button key={i} className="btn" onClick={() => startTask(i)}>✍️ 写：{t.genre}</button>
              : t.kind === 'spoken-turn'
                ? <button key={i} className="btn" onClick={() => startTask(i)}>🎙 说 · 录音排练（{t.timeLimitSec}s）</button>
                : <button key={i} className="btn ghost" disabled>🎙 对话模拟（即将开通）</button>)}
          </div>
        </div>
      </>}

      {view === 'practice' && selected && task && <>
        <h1>练习 · {SURFACE_ZH[selected.surface]}</h1>
        <p className="sub">{task.kind === 'spoken-turn'
          ? '录音 → grounded 语音评审（T1 prosody + T3 self-listen · 无发音分数）'
          : '复用现有写作二稿流程 · 提交后进入 grounded 管线'}</p>
        <div className="panel">
          {task.kind === 'written-artifact' && <>
            <p className="label">体裁：{task.genre}</p>
            <div className="template"><b>结构脚手架：</b>{task.structureHints.join(' → ')} · 目标 {task.wordRange[0]}–{task.wordRange[1]} 词</div>
            <textarea value={response} onChange={e => setResponse(e.target.value)} placeholder={task.brief} />
          </>}
          {task.kind === 'spoken-turn' && <>
            <p className="label">口语回合 · 限时 {task.timeLimitSec} 秒</p>
            <div className="template"><b>任务：</b>{task.brief}</div>
            <SessionRecorder limit={task.timeLimitSec} clip={take} disabled={busy || uploading}
              heading="录下你的回合" stopRequestRef={stopRequestRef}
              onClip={blob => { setTake(blob); uploadTake(blob); }}
              onActive={setMicMode}
              onDiscard={() => { setTake(null); setRecordingId(''); setUploadError(''); }} />
            {uploading && <p className="note">录音上传中…</p>}
            {uploadError && <p className="note">上传失败：{uploadError}
              <button className="btn ghost" onClick={() => take && uploadTake(take)}>重试上传</button></p>}
            {recordingId && !uploading && <p className="note">录音已就绪 ✓（{recordingId.slice(0, 8)}…）</p>}
          </>}
          {error && <p className="note">错误：{error}</p>}
          <div className="btnrow">
            <button className="btn"
              disabled={busy || uploading || micMode === 'recording' || (task.kind === 'spoken-turn' ? !recordingId : !response.trim())}
              onClick={submit}>{busy ? '提交中…' : task.kind === 'spoken-turn' ? '提交录音并获取反馈 →' : '提交并获取反馈 →'}</button>
            <button className="btn ghost" onClick={() => setView('scenario')}>返回场景</button>
          </div>
        </div>
      </>}

      {view === 'feedback' && <>
        <h1>反馈 · {selected ? SURFACE_ZH[selected.surface] : ''}</h1>
        <p className="sub">任务型维度 · 引用你的原文 · 无 band · 无虚假发音分数</p>
        <p className="state">任务状态：{taskState || 'queued'}{attemptId && <> · attempt {attemptId.slice(0, 12)}…</>}</p>
        {feedback.length === 0 && <p className="note">教练正在评审（runner 经 /mcp 认领任务）。反馈生成后自动显示；每 2.5 秒轮询一次。</p>}
        {feedback.map(f => <div className="panel" key={f.id}>
          <div className="feedback">{f.feedback}</div>
          {f.evidence && <div className="evidence">引用证据：{f.evidence}</div>}
        </div>)}
        <div className="note">ⓘ 本反馈只断言可测量、可引用的内容，不映射 IELTS band，不声称「达到某级职场英语水平」。口语沿用 T1 prosody + T3 self-listen（T2 已退役）。</div>
        <div className="btnrow">
          {task?.kind === 'spoken-turn'
            ? <button className="btn ghost" onClick={() => { resetVoice(); setView('practice'); }}>🎙 再录一版</button>
            : <button className="btn ghost" onClick={() => setView('practice')}>✍️ 二稿改进</button>}
          <button className="btn ghost" onClick={() => setView('map')}>回到场景地图</button>
        </div>
      </>}
    </div>
  );
}
