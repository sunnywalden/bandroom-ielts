'use client';
import type { MutableRefObject } from 'react';
import SessionRecorder, { type MicMode } from '@/app/speaking-recorder';
import { VALID_PLAYBACK_RATES, type PlaybackRate, type SubtitleModeUi } from '@/lib/workplace/profile-shared';
import type { WorkplaceScenario, WorkplaceTask } from '@/lib/workplace/scenario';
import WorkplaceFeedbackCard from './feedback-card';
import { stageStatusLabel } from './feedback-view';
import WorkplaceWritingStudio from './writing-studio';
import { WORKPLACE_SURFACE_ZH } from './workplace-types';

export type TurnReview = {
  turnIndex: number;
  attemptId: string;
  recordingId?: string | null;
  analysisJson?: string | null;
  state: string;
  stage?: string | null;
  kind?: string | null;
  feedback?: string;
  evidence?: string;
  error?: string;
};

export default function PracticeView({
  scenario,
  task,
  taskIndex,
  response,
  firstDraft,
  firstDraftFeedback,
  customTopic,
  customGoal,
  customRisk,
  customBlocked,
  customErrorMsg,
  onChangeTopic,
  onChangeGoal,
  onChangeRisk,
  onClearCustom,
  onChangeResponse,
  take,
  onTake,
  onDiscardTake,
  onRetryUpload,
  recordingId,
  uploading,
  uploadError,
  micMode,
  onMicMode,
  stopRequestRef,
  stepMode,
  onStepMode,
  subtitleMode,
  onSubtitleMode,
  playRate,
  onPlayRate,
  autoPlaying,
  onToggleAutoPlay,
  revealedTurns,
  onToggleRevealTurn,
  playingKey,
  ttsLoadingKey,
  ttsErrorKey,
  onPlaySay,
  convCursor,
  meetingFinished,
  stepWaitingNext,
  turnReviews,
  sortedTurnReviews,
  readyTurnCount,
  totalScriptedTurns,
  onAdvanceAfterTurn,
  onRestartTask,
  onGoFeedback,
  onBackScenario,
  reviewStatusLine,
  error,
  busy,
  pending,
  onSubmit,
}: {
  scenario: WorkplaceScenario;
  task: WorkplaceTask;
  taskIndex: number;
  response: string;
  firstDraft: string;
  firstDraftFeedback: string;
  customTopic: string;
  customGoal: string;
  customRisk: string;
  customBlocked: boolean;
  customErrorMsg?: string;
  onChangeTopic: (v: string) => void;
  onChangeGoal: (v: string) => void;
  onChangeRisk: (v: string) => void;
  onClearCustom: () => void;
  onChangeResponse: (v: string) => void;
  take: Blob | null;
  onTake: (b: Blob) => void;
  onDiscardTake: () => void;
  onRetryUpload: () => void;
  recordingId: string;
  uploading: boolean;
  uploadError: string;
  micMode: MicMode;
  onMicMode: (m: MicMode) => void;
  stopRequestRef: MutableRefObject<(() => void) | null>;
  stepMode: boolean;
  onStepMode: (b: boolean) => void;
  subtitleMode: SubtitleModeUi;
  onSubtitleMode: (m: SubtitleModeUi) => void;
  playRate: PlaybackRate;
  onPlayRate: (r: PlaybackRate) => void;
  autoPlaying: boolean;
  onToggleAutoPlay: () => Promise<void>;
  revealedTurns: Record<number, boolean>;
  onToggleRevealTurn: (idx: number) => void;
  playingKey: string | null;
  ttsLoadingKey: string | null;
  ttsErrorKey: string | null;
  onPlaySay: (idx: number) => Promise<void>;
  convCursor: number;
  meetingFinished: boolean;
  stepWaitingNext: number | null;
  turnReviews: Record<number, TurnReview>;
  sortedTurnReviews: TurnReview[];
  readyTurnCount: number;
  totalScriptedTurns: number;
  onAdvanceAfterTurn: (turnIdx: number) => void;
  onRestartTask: () => void;
  onGoFeedback: () => void;
  onBackScenario: () => void;
  reviewStatusLine: string;
  error: string;
  busy: boolean;
  pending: boolean;
  onSubmit: () => Promise<void>;
}) {
  return (
    <>
      <h1>练习 · {WORKPLACE_SURFACE_ZH[scenario.surface] ?? scenario.surface}</h1>
      <p className="sub">
        {task.kind === 'spoken-turn'
          ? '② 练 · 独白排练 → 语音证据反馈（T1 节奏线索 + 原音对照自听 · 无考试分数）'
          : task.kind === 'meeting' || task.kind === 'conversation'
            ? '剧本模拟 · 录音提交后后台评审，连贯推进整场会议（无虚假同事反应）'
            : task.kind === 'clarify-mcq'
              ? '① 学 · 理解自测 · 选出判断，教练对照正确答案讲解'
              : '③ 用 · 职场异步写作工作台 · 支持首稿→二稿词级对照修订'}
      </p>

      {task.kind !== 'clarify-mcq' && (
        <>
          <details className="cheatsheet">
            <summary>📋 展开本场小抄（目标短语 · 语气三档 · 成功标准）</summary>
            <div className="cheatsheet-body">
              <div className="cs-col">
                <p className="label">目标短语</p>
                {scenario.phraseBank.map(([en, zh], i) => (
                  <div className="phrase" key={i}><b>{en}</b><span>{zh}</span></div>
                ))}
              </div>
              {scenario.registerLadders.length > 0 && (
                <div className="cs-col">
                  <p className="label">语气三档（direct → softened → diplomatic）</p>
                  {scenario.registerLadders.map((l, i) => (
                    <div key={i}>
                      <div className="rung"><span className="step d">direct</span><span className="txt">{l.direct}</span></div>
                      <div className="rung"><span className="step s">softened</span><span className="txt">{l.softened}</span></div>
                      <div className="rung"><span className="step p">diplomatic</span><span className="txt">{l.diplomatic}</span></div>
                    </div>
                  ))}
                </div>
              )}
              <div className="cs-col">
                <p className="label">任务成功标准</p>
                <ul className="criteria">{scenario.successCriteria.map((c, i) => <li key={i}><span className="box">·</span>{c}</li>)}</ul>
              </div>
            </div>
          </details>

          <details className="custom-ctx">
            <summary>
              <span>📝 带入明天真实会议的脱敏背景（选填 · 仅作补充语境）</span>
              {customTopic.trim() && <span className="mode-badge meet">已附加脱敏背景</span>}
            </summary>
            <div className="custom-ctx-body">
              <p className="sl-hint">请勿填写公司真实机密、姓名、邮箱、账号或凭证；教练仍按官方任务成功标准客观评判。</p>
              <label className="ctx-field">
                <span>明天会议主题（1–180 字符）*</span>
                <input type="text" aria-label="自定义会议主题" maxLength={180} value={customTopic} onChange={e => onChangeTopic(e.target.value)}
                  placeholder="例如：Payment release Go/No-Go with Backend Lead" />
              </label>
              <label className="ctx-field">
                <span>你要达成的目标（1–180 字符）*</span>
                <input type="text" aria-label="自定义会议目标" maxLength={180} value={customGoal} onChange={e => onChangeGoal(e.target.value)}
                  placeholder="例如：Approve conditional go" />
              </label>
              <label className="ctx-field">
                <span>关键风险或需要拍板的事项（选填）</span>
                <input type="text" aria-label="自定义风险或请求" maxLength={180} value={customRisk} onChange={e => onChangeRisk(e.target.value)}
                  placeholder="例如：One known cosmetic bug; rollback under 5m" />
              </label>
              {customBlocked && customErrorMsg && <p className="ctx-warn" role="alert">⚠ 脱敏校验未通过：{customErrorMsg}</p>}
              {!customBlocked && customTopic.trim() && customGoal.trim() && (
                <p className="ctx-ok" role="status">✓ 脱敏校验通过：将作为学习者自填背景随本次排练提交。</p>
              )}
              {(customTopic || customGoal || customRisk) && (
                <button type="button" className="btn ghost sm" onClick={onClearCustom}>清空自填背景</button>
              )}
            </div>
          </details>
        </>
      )}

      <div className="panel">
        {task.kind === 'clarify-mcq' && (
          <>
            <p className="label">理解自测 · 澄清判断</p>
            <div className="template"><b>情境：</b>{task.prompt}</div>
            <div className="mcq" role="radiogroup" aria-label="选择最合适的判断">
              {task.choices.map((c, i) => (
                <button key={i} role="radio" aria-checked={response === String(i)}
                  className={`mcq-opt${response === String(i) ? ' on' : ''}`} onClick={() => onChangeResponse(String(i))}>
                  <span className="mcq-letter">{'ABC'[i]}</span><span>{c}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {task.kind === 'written-artifact' && (
          <WorkplaceWritingStudio
            genre={task.genre}
            brief={task.brief}
            wordRange={task.wordRange}
            structureHints={task.structureHints}
            value={response}
            onChange={onChangeResponse}
            firstDraft={firstDraft}
            previousFeedback={firstDraftFeedback}
          />
        )}

        {(task.kind === 'spoken-turn' || task.kind === 'conversation' || task.kind === 'meeting') && (() => {
          const scripted = task.kind === 'conversation' || task.kind === 'meeting';
          const turn = scripted ? task.turns[convCursor] : null;
          const learner = !meetingFinished && turn && ((task.kind === 'conversation' && turn.kind === 'learner') || (task.kind === 'meeting' && turn.kind === 'act')) ? turn : null;
          const limit = learner ? learner.timeLimitSec : task.kind === 'spoken-turn' ? task.timeLimitSec : 30;
          const brief = learner ? learner.brief : task.kind === 'spoken-turn' ? task.brief : '';
          const moveZh: Record<string, string> = { open: '主持开场', update: '角色更新', question: '提问', answer: '回答', transition: '过渡', close: '收尾' };
          const actZh: Record<string, string> = { update: '你的更新', answer: '回答提问', ask: '你的提问' };
          const roleLabel = (key: string) => task.kind === 'meeting' ? (task.roles.find(r => r.key === key)?.label ?? key) : key;
          const visibleLimit = meetingFinished && scripted ? task.turns.length : convCursor + 1;
          const stepReview = stepWaitingNext !== null ? turnReviews[stepWaitingNext] : undefined;

          return (
            <>
              {scripted && (
                <div className="meet-bar">
                  <p className="label">
                    {task.kind === 'meeting' ? `🏛 ${task.title} · 真实会议模拟` : `🎭 问答强化 · ${task.title} · 会议模拟子模式`}
                  </p>
                  <label className="pace-toggle">
                    <input type="checkbox" checked={stepMode} disabled={pending || sortedTurnReviews.length > 0}
                      onChange={e => onStepMode(e.target.checked)} />
                    <span>逐轮等反馈模式（默认连贯不中断）</span>
                  </label>
                </div>
              )}

              {task.kind === 'meeting' && (
                <div className="listen-bar" role="toolbar" aria-label="会议听力与播放控制">
                  <button type="button" className="btn sm" onClick={() => void onToggleAutoPlay()}>
                    {autoPlaying ? '⏸ 停止连播' : '▶ 自动连播到我发言'}
                  </button>
                  <div className="seg-group" role="group" aria-label="字幕模式">
                    {([['blind', '盲听'], ['en', '仅英文'], ['both', '中英对照']] as const).map(([mode, lbl]) => (
                      <button key={mode} type="button" aria-pressed={subtitleMode === mode}
                        className={`seg-btn${subtitleMode === mode ? ' on' : ''}`}
                        onClick={() => onSubtitleMode(mode)}>{lbl}</button>
                    ))}
                  </div>
                  <div className="seg-group" role="group" aria-label="播放语速">
                    {VALID_PLAYBACK_RATES.map(r => (
                      <button key={r} type="button" aria-pressed={playRate === r}
                        className={`seg-btn${playRate === r ? ' on' : ''}`}
                        onClick={() => onPlayRate(r)}>{r}×</button>
                    ))}
                  </div>
                </div>
              )}

              {task.kind === 'conversation' && (
                <>
                  <div className="note">ⓘ 会议问答的专项预演：对手台词为剧本模拟（非真实同事反应）；反馈只评估你自己的输出。</div>
                  <div className="conv">
                    {task.turns.slice(0, visibleLimit).map((x, i) => x.kind === 'counterpart'
                      ? <div className="conv-bubble" key={i}>
                          <span className="conv-role"><span className="sim-badge">模拟</span>{task.roles.find(r => r.key === x.role)?.label ?? x.role}</span>
                          <span className="conv-en">{x.en}</span>
                          <span className="conv-zh">{x.zh}</span>
                        </div>
                      : (i < convCursor || meetingFinished || stepWaitingNext === i) && turnReviews[i]
                        ? <div className="conv-mine" key={i}>
                            🎙 你的回合 · {turnReviews[i].feedback ? '✓ 反馈已就绪' : turnReviews[i].error ? '⚠ 评审失败' : '⏳ 后台评审中…'}
                          </div>
                        : null)}
                  </div>
                </>
              )}

              {task.kind === 'meeting' && (
                <>
                  <div className="note">ⓘ {task.setting} · 参与者发言为剧本模拟（合成音色，非真人）；反馈只评估你自己的输出。</div>
                  <div className="conv">
                    {task.turns.slice(0, visibleLimit).map((x, i) => {
                      if (x.kind === 'say') {
                        const sayKey = `say:${scenario.id}:${scenario.version}:${taskIndex}:${i}`;
                        const isPlaying = playingKey === sayKey;
                        const isLoading = ttsLoadingKey === sayKey;
                        const isRevealed = Boolean(revealedTurns[i]);
                        const showEn = subtitleMode !== 'blind' || isRevealed;
                        const showZh = subtitleMode === 'both' || isRevealed;
                        return (
                          <div className={`conv-bubble${x.move === 'question' ? ' q' : ''}${x.move === 'close' ? ' close' : ''}${isPlaying ? ' speaking' : ''}`}
                            key={i} role="group" aria-label={`${roleLabel(x.role)} ${moveZh[x.move]}`}>
                            <span className="conv-role">
                              <span className="sim-badge">模拟</span>{roleLabel(x.role)}<span className="move-tag">{moveZh[x.move]}</span>
                              {x.to && <> → {x.to === 'learner' ? '你' : roleLabel(x.to)}</>}
                              {subtitleMode !== 'both' && (
                                <button type="button" className="icon-btn" onClick={() => onToggleRevealTurn(i)}>
                                  {isRevealed ? '收起文本' : subtitleMode === 'blind' ? '看原文' : '译'}
                                </button>
                              )}
                              <button className="tts-btn" aria-pressed={isPlaying} aria-label={`播放 ${roleLabel(x.role)} 的发言`}
                                disabled={isLoading} onClick={() => void onPlaySay(i)}>
                                {isLoading ? '…' : isPlaying ? '⏸' : '▶'}
                              </button>
                            </span>
                            {showEn ? <span className="conv-en">{x.en}</span> : <span className="conv-zh">🎧 盲听模式：点击右上 ▶ 收听语音，或点「看原文」查看台词。</span>}
                            {showZh && <span className="conv-zh">{x.zh}</span>}
                            {ttsErrorKey === sayKey && <span className="conv-zh">语音不可用，可展开文本阅读。</span>}
                          </div>
                        );
                      }
                      return (i < convCursor || meetingFinished || stepWaitingNext === i) && x.kind === 'act' && turnReviews[i]
                        ? <div className="conv-mine" key={i}>
                            🎙 {actZh[x.expect]} · {turnReviews[i].feedback ? '✓ 反馈已就绪' : turnReviews[i].error ? '⚠ 评审失败' : '⏳ 后台评审中…'}
                          </div>
                        : null;
                    })}
                  </div>
                </>
              )}

              {stepReview?.feedback && stepWaitingNext !== null && (
                <div className="step-inline">
                  <WorkplaceFeedbackCard
                    heading={`本回合即时反馈（回合 ${stepWaitingNext + 1}）`}
                    feedbackText={stepReview.feedback}
                    evidence={stepReview.evidence}
                    recordingId={stepReview.recordingId}
                    analysisJson={stepReview.analysisJson}
                    successCriteria={scenario.successCriteria}
                  />
                  <div className="btnrow">
                    <button className="btn" onClick={() => onAdvanceAfterTurn(stepWaitingNext)}>继续下一回合 →</button>
                  </div>
                </div>
              )}

              {meetingFinished ? (
                <div className="meet-done" role="status">
                  <p className="label">🏛 会议已完整收尾</p>
                  <p className="meet-done-copy">
                    已完成全部 {totalScriptedTurns} 个你的发言回合（当前 {readyTurnCount}/{totalScriptedTurns} 回合评审已就绪{readyTurnCount < totalScriptedTurns ? '，其余正在后台分析' : ''}）。
                  </p>
                  <div className="btnrow">
                    <button className="btn" onClick={onGoFeedback}>查看整场逐回合复盘 →</button>
                    <button className="btn ghost" onClick={onRestartTask}>🎭 再演一遍</button>
                  </div>
                </div>
              ) : stepWaitingNext === null && (
                <>
                  <p className="label">
                    {task.kind === 'meeting' && learner?.kind === 'act'
                      ? `${actZh[learner.expect]} · 限时 ${limit} 秒`
                      : scripted ? `你的回合 · 限时 ${limit} 秒` : `独白排练 · 限时 ${limit} 秒`}
                  </p>
                  <div className="template">
                    <b>任务：</b>{brief}{learner && <> · 焦点：{learner.focus.join(' / ')}</>}
                    {task.kind === 'meeting' && learner?.kind === 'act' && learner.to && <> · 对象：{learner.to === 'learner' ? '你' : roleLabel(learner.to)}</>}
                  </div>
                  <div className="sticky-recorder-bar">
                    <SessionRecorder limit={limit} clip={take} disabled={busy || uploading || pending}
                      heading="录下你的回合" stopRequestRef={stopRequestRef}
                      onClip={onTake}
                      onActive={onMicMode}
                      onDiscard={onDiscardTake} />
                    {uploading && <p className="note">录音上传中…</p>}
                    {uploadError && (
                      <p className="note">
                        上传失败：{uploadError}
                        <button className="btn ghost" onClick={onRetryUpload}>重试上传</button>
                      </p>
                    )}
                    {recordingId && !uploading && !pending && <p className="note">录音已就绪 ✓</p>}
                  </div>
                  {scripted && pending && (
                    <p className="note" role="status">
                      {busy ? '正在提交录音…' : `🎧 ${stageStatusLabel(turnReviews[convCursor]?.state ?? 'queued', turnReviews[convCursor]?.stage, 'speaking')}`}
                    </p>
                  )}
                </>
              )}
            </>
          );
        })()}

        {reviewStatusLine && task.kind !== 'clarify-mcq' && <p className="wait-sub" role="status">{reviewStatusLine}</p>}
        {error && <p className="note" role="alert">提示：{error}</p>}
        {!meetingFinished && stepWaitingNext === null && (() => {
          const isSpoken = task.kind !== 'written-artifact' && task.kind !== 'clarify-mcq';
          const canEndNow = isSpoken && micMode === 'recording';
          return (
            <div className="btnrow">
              <button
                className="btn"
                disabled={busy || pending || uploading || customBlocked || (isSpoken ? (micMode === 'waiting' || micMode === 'stopping' || (!canEndNow && !recordingId)) : !response.trim())}
                onClick={() => (canEndNow ? stopRequestRef.current?.() : void onSubmit())}
              >
                {pending
                  ? '评审中…'
                  : busy
                    ? '提交中…'
                    : canEndNow
                      ? '结束录音并上传'
                      : task.kind === 'clarify-mcq'
                        ? '提交选择并获取讲解 →'
                        : task.kind === 'written-artifact'
                          ? (firstDraft ? '提交二稿并对比变化 →' : '提交并获取反馈 →')
                          : (task.kind === 'meeting' || task.kind === 'conversation') && !stepMode
                            ? '提交本回合并继续会议 →'
                            : '提交录音并获取反馈 →'}
              </button>
              <button className="btn ghost" onClick={onBackScenario}>返回场景</button>
            </div>
          );
        })()}
      </div>
    </>
  );
}
