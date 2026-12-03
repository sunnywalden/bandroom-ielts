'use client';
import type { WorkplaceScenario, WorkplaceTask } from '@/lib/workplace/scenario';
import WorkplaceFeedbackCard from './feedback-card';
import { stageStatusLabel } from './feedback-view';
import { READINESS_META, WORKPLACE_SURFACE_ZH, type AsrFlagEntry, type ReadinessEntry, type ReadinessLevel } from './workplace-types';
import type { TurnReview } from './PracticeView';

export type FeedbackItem = {
  id: string;
  feedback: string;
  evidence: string;
  analysisJson?: string | null;
  createdAt: string;
};

export default function FeedbackView({
  scenario,
  task,
  lastSubmittedCustom,
  sortedTurnReviews,
  readyTurnCount,
  feedback,
  feedbackRecordingId,
  taskState,
  taskError,
  taskStageName,
  taskKindName,
  reviewStatusLine,
  activeAttemptId,
  activePrior,
  activeReadiness,
  activeAsrFlag,
  asrFlags,
  stateNotice,
  onFlagAsr,
  onSaveReadiness,
  onRetryWithCompare,
  onRestartScripted,
  onRetryMcq,
  onGoProgress,
  onGoLibrary,
}: {
  scenario: WorkplaceScenario | null;
  task?: WorkplaceTask;
  lastSubmittedCustom: boolean;
  sortedTurnReviews: TurnReview[];
  readyTurnCount: number;
  feedback: FeedbackItem[];
  feedbackRecordingId: string | null;
  taskState: string;
  taskError?: string | null;
  taskStageName: string | null;
  taskKindName: string | null;
  reviewStatusLine: string;
  activeAttemptId: string;
  activePrior: { feedback: string; quote: string } | null;
  activeReadiness?: ReadinessEntry;
  activeAsrFlag?: AsrFlagEntry;
  asrFlags: AsrFlagEntry[];
  stateNotice: string;
  onFlagAsr: (attemptId: string, note: string) => void;
  onSaveReadiness: (attemptId: string, level: ReadinessLevel) => void;
  onRetryWithCompare: () => void;
  onRestartScripted: () => void;
  onRetryMcq: () => void;
  onGoProgress: () => void;
  onGoLibrary: () => void;
}) {
  const structuredReady = feedback.some(f => f.feedback.includes('（一）') || f.feedback.includes('任务成功标准'));
  const showTopCriteriaFallback = Boolean(scenario && sortedTurnReviews.length === 0 && !structuredReady);

  return (
    <>
      <h1>反馈 · {scenario ? (WORKPLACE_SURFACE_ZH[scenario.surface] ?? scenario.surface) : '练习复盘'}</h1>
      <p className="sub">任务型三态观察 · 引用你的原文 · 无语言考试分数 · 无虚假同事反应</p>

      {lastSubmittedCustom && (
        <div className="ctx-ok" role="note" style={{ marginBottom: 12 }}>
          ⓘ 本次排练附带了你自填的脱敏会议背景（学习者自填数据），教练仍严格按服务端官方任务成功标准逐条评判。
        </div>
      )}

      {sortedTurnReviews.length === 0 && feedback.length === 0 && (
        <div className="panel wait-panel" role="status">
          <p className="label">评审进度</p>
          <p className="wait-main">🎧 {stageStatusLabel(taskState || 'queued', taskStageName, taskKindName, taskError)}</p>
          {reviewStatusLine && !(taskState === 'blocked' && taskError === 'model_provider_arrears') && <p className="wait-sub">{reviewStatusLine}</p>}
          <p className="wait-sub">反馈生成后将自动呈现；基于你的原话与任务成功标准逐条给出证据，不打假分。</p>
        </div>
      )}

      {showTopCriteriaFallback && scenario && (
        <div className="panel">
          <p className="label">任务成功标准对照 · 教练逐条引用你的原文给出观察</p>
          <ul className="criteria">{scenario.successCriteria.map((c, i) => <li key={i}><span className="box">·</span>{c}</li>)}</ul>
        </div>
      )}

      {sortedTurnReviews.length > 0 && (
        <>
          <p className="label">会议 / 对话模拟 · 逐回合复盘（已就绪 {readyTurnCount}/{sortedTurnReviews.length} 回合）</p>
          {sortedTurnReviews.map((r, idx) => r.feedback ? (
            <WorkplaceFeedbackCard
              key={r.turnIndex}
              heading={`第 ${idx + 1} 次发言回合（剧本第 ${r.turnIndex + 1} 轮）`}
              feedbackText={r.feedback}
              evidence={r.evidence}
              recordingId={r.recordingId}
              analysisJson={r.analysisJson}
              successCriteria={scenario?.successCriteria ?? []}
              onFlagAsr={note => onFlagAsr(r.attemptId, note)}
              asrFlagSaved={asrFlags.find(f => f.attemptId === r.attemptId)?.note}
            />
          ) : (
            <div className="panel wait-panel" key={r.turnIndex} role="status">
              <p className="label">第 {idx + 1} 次发言回合（剧本第 ${r.turnIndex + 1} 轮）</p>
              <p className="wait-main">{r.error ? `⚠ ${r.error}` : `🎧 ${stageStatusLabel(r.state, r.stage, r.kind)}`}</p>
            </div>
          ))}
        </>
      )}

      {feedback.map(f => (
        <WorkplaceFeedbackCard
          key={f.id}
          feedbackText={f.feedback}
          evidence={f.evidence}
          recordingId={feedbackRecordingId}
          analysisJson={f.analysisJson}
          successCriteria={scenario?.successCriteria ?? []}
          previousFeedbackText={activePrior?.feedback}
          previousQuote={activePrior?.quote}
          onFlagAsr={activeAttemptId ? note => onFlagAsr(activeAttemptId, note) : undefined}
          asrFlagSaved={activeAsrFlag?.note}
        />
      ))}

      {(feedback.length > 0 || readyTurnCount > 0) && activeAttemptId && scenario && (
        <div className="panel ready-card" role="region" aria-label="明天敢不敢用主观就绪度自评">
          <div className="ready-head">
            <b>明天真实工作里，这段表达你敢用吗？</b>
            <span className="mode-badge">主观信心自评 · 非客观能力评分</span>
          </div>
          <div className="ready-btns">
            {(['not_ready', 'with_notes', 'ready'] as const).map(lv => (
              <button
                key={lv}
                type="button"
                aria-pressed={activeReadiness?.level === lv}
                className={`rchip${activeReadiness?.level === lv ? ' on' : ''}`}
                onClick={() => onSaveReadiness(activeAttemptId, lv)}
              >
                {READINESS_META[lv].label}
              </button>
            ))}
          </div>
          {stateNotice && <p className="sl-hint" role="status">{stateNotice}</p>}
        </div>
      )}

      <div className="note">ⓘ 本反馈只断言可测量、可引用的内容，绝不生成虚假分数或语言考试等级声称。</div>

      <div className="btnrow">
        {task?.kind === 'spoken-turn'
          ? <button className="btn ghost" onClick={onRetryWithCompare}>🎙 再录一版（带前后对照）</button>
          : task?.kind === 'conversation' || task?.kind === 'meeting'
            ? <button className="btn ghost" onClick={onRestartScripted}>🎭 再演一遍</button>
            : task?.kind === 'clarify-mcq'
              ? <button className="btn ghost" onClick={onRetryMcq}>📖 再测一次</button>
              : scenario && <button className="btn ghost" onClick={onRetryWithCompare}>✍️ 二稿改进（带词级 Diff）</button>}
        <button className="btn ghost" onClick={onGoProgress}>📊 查看历史与进度</button>
        <button className="btn ghost" onClick={onGoLibrary}>浏览全部场景</button>
      </div>
    </>
  );
}
