'use client';
// V2 Phase A — Evidence-First Workplace Feedback Card.
// Renders honest three-state criteria verdicts (never fake green checkmarks),
// interactive T3 self-listen A/B audio contrast (learner clip + dictionary
// reference), highlighted single next-step micro-drill, and progressive
// disclosure for statistical T1/T2 honesty notes.
import { useRef, useState } from 'react';
import RecordingClipPlayer from '../recording-clip-player';
import { CONTRAST_UNAVAILABLE_HINT, dictionaryUrlFor, referenceAudioFor } from '../pronunciation-reference';
import { parseWorkplaceFeedback, recordingIdFromEvidence, type CriterionState } from './feedback-view';

const STATE_META: Record<CriterionState, { icon: string; label: string; cls: string }> = {
  observed: { icon: '✓', label: '观察到', cls: 'obs' },
  partial: { icon: '◐', label: '部分观察', cls: 'part' },
  unobserved: { icon: '○', label: '本次未观察', cls: 'miss' },
  unknown: { icon: '·', label: '待对照', cls: 'unk' },
};

function ReferenceWordPlayer({ word }: { word: string }) {
  const audio = useRef<HTMLAudioElement>(null);
  const [status, setStatus] = useState<'idle' | 'loading' | 'playing' | 'error'>('idle');
  const ref = referenceAudioFor(word);
  const dictUrl = dictionaryUrlFor(word);
  if (!ref) return <span className="sl-hint">{CONTRAST_UNAVAILABLE_HINT}</span>;

  async function toggle() {
    const el = audio.current;
    if (!el) return;
    if (status === 'playing') {
      el.pause();
      setStatus('idle');
      return;
    }
    setStatus('loading');
    try {
      if (el.error) el.load();
      el.currentTime = 0;
      await el.play();
      setStatus('playing');
    } catch {
      setStatus('error');
    }
  }

  return (
    <span className="sl-ref">
      <audio ref={audio} src={ref.url} preload="none" onEnded={() => setStatus('idle')} onError={() => setStatus('error')} />
      <button type="button" className="sl-btn" onClick={toggle} aria-label={`播放 ${word} ${ref.noun}`}>
        {status === 'loading' ? '加载参考音…' : status === 'playing' ? `⏸ 停止 ${ref.noun}` : `▶ ${ref.noun}`}
      </button>
      <span className="sl-src">
        {ref.ipa && <code>{ref.ipa}</code>}
        {ref.sourceLabel && dictUrl ? (
          <a href={dictUrl} target="_blank" rel="noreferrer">{ref.sourceLabel}</a>
        ) : ref.sourceLabel ? ref.sourceLabel : null}
      </span>
      {status === 'error' && <span className="sl-hint">{ref.status.error}</span>}
    </span>
  );
}

export default function WorkplaceFeedbackCard({
  feedbackText,
  evidence,
  successCriteria,
  recordingId,
  heading,
}: {
  feedbackText: string;
  evidence?: string;
  successCriteria: string[];
  recordingId?: string | null;
  heading?: string;
}) {
  const parsed = parseWorkplaceFeedback(feedbackText, successCriteria);
  const clipId = recordingId || recordingIdFromEvidence(evidence);

  if (!parsed.structured) {
    return (
      <div className="panel">
        {heading && <p className="label">{heading}</p>}
        <div className="feedback">{feedbackText}</div>
        {evidence && <div className="evidence">引用证据：{evidence}</div>}
      </div>
    );
  }

  return (
    <div className="panel fb-card">
      {heading && <p className="label">{heading}</p>}

      {parsed.criteria.length > 0 && (
        <div className="fb-section">
          <p className="label">任务成功标准对照（基于你本次原文的三态观察）</p>
          <div className="crit-grid" role="list" aria-label="任务成功三态观察">
            {parsed.criteria.map((c, i) => {
              const meta = STATE_META[c.state];
              return (
                <div className={`crit-card crit-${meta.cls}`} role="listitem" key={i}>
                  <div className="crit-head">
                    <span className={`crit-badge crit-${meta.cls}`}>{meta.icon} {meta.label}</span>
                    <b>{c.label}</b>
                  </div>
                  {c.detail && <p className="crit-detail">{c.detail}</p>}
                </div>
              );
            })}
          </div>
          {parsed.overall && <p className="fb-overall">{parsed.overall}</p>}
        </div>
      )}

      {parsed.quote && (
        <div className="fb-section">
          <p className="label">你的原话引文</p>
          <blockquote className="fb-quote" lang="en">{parsed.quote}</blockquote>
        </div>
      )}

      {parsed.rewrites && (
        <div className="fb-section">
          <p className="label">Register 语气与表达改写建议</p>
          <div className="fb-prose">{parsed.rewrites}</div>
        </div>
      )}

      {parsed.reasons && (
        <div className="fb-section">
          <p className="label">观察依据与修改原因</p>
          <div className="fb-prose">{parsed.reasons}</div>
        </div>
      )}

      {parsed.nextStep && (
        <div className="fb-next" role="region" aria-label="下一步微练习">
          <p className="label">🎯 下一步 · 只练这 1 个微动作</p>
          <p className="fb-next-body">{parsed.nextStep}</p>
        </div>
      )}

      {(parsed.selfListen.length > 0 || clipId) && (
        <div className="fb-section sl-box">
          <p className="label">🎧 自听对比（非错误断言 · 仅用于对照判断）</p>
          {parsed.selfListen.length > 0 ? (
            <div className="sl-list">
              {parsed.selfListen.map((pt, idx) => (
                <div className="sl-row" key={idx}>
                  <div className="sl-meta">
                    <b lang="en">{pt.word}</b>
                    <span className="sl-time">第 {pt.sec.toFixed(2)} 秒</span>
                  </div>
                  <div className="sl-controls">
                    {clipId ? (
                      <RecordingClipPlayer
                        recordingId={clipId}
                        endpoint="/api/workplace/recording"
                        startMs={Math.round(pt.sec * 1000)}
                        anchorMs={Math.round(pt.sec * 1000)}
                        label={`我的 ${pt.word}`}
                      />
                    ) : (
                      <span className="sl-hint">原录音片段暂未绑定</span>
                    )}
                    <ReferenceWordPlayer word={pt.word} />
                  </div>
                </div>
              ))}
            </div>
          ) : clipId ? (
            <div className="sl-controls">
              <audio controls preload="none" src={`/api/workplace/recording?id=${encodeURIComponent(clipId)}`} />
              <span className="sl-hint">可完整回听本次提交的原录音</span>
            </div>
          ) : null}
        </div>
      )}

      {(parsed.disclosures.length > 0 || evidence) && (
        <details className="honesty-drawer">
          <summary>ⓘ 查看发音画像、声学证据与 T1 可靠性技术说明（诚实边界）</summary>
          <div className="honesty-body">
            {evidence && <div className="evidence">引用证据：{evidence}</div>}
            {parsed.disclosures.map((d, i) => (
              <div className="honesty-block" key={i}>{d}</div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
