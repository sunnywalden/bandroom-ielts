'use client';
// V2 Phase A + B — Evidence-First Workplace Feedback Card.
// Renders honest three-state criteria verdicts (never fake green checkmarks),
// interactive T3 self-listen A/B audio contrast (learner clip + dictionary
// reference), 10-second in-place micro-drill recorder + A/B audition (B2),
// before/after cross-attempt comparison (B2), transparent ASR slip flagging
// (B5), and progressive disclosure for statistical T1/T2 honesty notes.
import { useEffect, useMemo, useRef, useState } from 'react';
import RecordingClipPlayer from '../recording-clip-player';
import SessionRecorder from '../speaking-recorder';
import { diffWords } from '../writing-diff';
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

function readAnalysisTier(analysisJson?: string | null): string | null {
  if (!analysisJson) return null;
  try {
    const parsed = JSON.parse(analysisJson) as { analysisTier?: unknown };
    return typeof parsed?.analysisTier === 'string' ? parsed.analysisTier : null;
  } catch {
    return null;
  }
}

export default function WorkplaceFeedbackCard({
  feedbackText,
  evidence,
  successCriteria,
  recordingId,
  analysisJson,
  heading,
  previousFeedbackText,
  previousQuote,
  onFlagAsr,
  asrFlagSaved,
}: {
  feedbackText: string;
  evidence?: string;
  successCriteria: string[];
  recordingId?: string | null;
  analysisJson?: string | null;
  heading?: string;
  previousFeedbackText?: string | null;
  previousQuote?: string | null;
  onFlagAsr?: (note: string) => void;
  asrFlagSaved?: string;
}) {
  const parsed = useMemo(() => parseWorkplaceFeedback(feedbackText, successCriteria), [feedbackText, successCriteria]);
  const analysisTier = useMemo(() => readAnalysisTier(analysisJson), [analysisJson]);
  const transcriptOnly = analysisTier === 'transcript-only';
  const prevParsed = useMemo(
    () => (previousFeedbackText ? parseWorkplaceFeedback(previousFeedbackText, successCriteria) : null),
    [previousFeedbackText, successCriteria],
  );
  const clipId = recordingId || recordingIdFromEvidence(evidence);

  // Phase B2: 10-second in-place micro-drill state
  const [drillOpen, setDrillOpen] = useState(false);
  const [drillBlob, setDrillBlob] = useState<Blob | null>(null);
  const [drillUrl, setDrillUrl] = useState('');
  const drillStopRef = useRef<(() => void) | null>(null);

  // Phase B5: transparent ASR slip note
  const [asrOpen, setAsrOpen] = useState(false);
  const [asrNote, setAsrNote] = useState('');

  useEffect(() => {
    if (!drillBlob) { setDrillUrl(''); return; }
    const u = URL.createObjectURL(drillBlob);
    setDrillUrl(u);
    return () => { URL.revokeObjectURL(u); };
  }, [drillBlob]);

  const criteriaTransitions = useMemo(() => {
    if (!prevParsed?.structured || !parsed.structured) return [];
    const out: { label: string; from: CriterionState; to: CriterionState; changed: boolean }[] = [];
    parsed.criteria.forEach((curr, i) => {
      const prev = prevParsed.criteria[i];
      if (!prev || prev.state === 'unknown' || curr.state === 'unknown') return;
      out.push({ label: curr.label, from: prev.state, to: curr.state, changed: prev.state !== curr.state });
    });
    return out;
  }, [prevParsed, parsed]);

  const quoteDiff = useMemo(() => {
    const a = (previousQuote || prevParsed?.quote || '').trim();
    const b = parsed.quote.trim();
    if (!a || !b || a === b) return [];
    return diffWords(a, b);
  }, [previousQuote, prevParsed, parsed.quote]);

  if (!parsed.structured) {
    return (
      <div className="panel">
        {heading && <p className="label">{heading}</p>}
        {transcriptOnly && <p className="mode-badge" role="note">基于转写文本，未做声学分析</p>}
        <div className="feedback">{feedbackText}</div>
        {evidence && <div className="evidence">引用证据：{evidence}</div>}
      </div>
    );
  }

  return (
    <div className="panel fb-card">
      {heading && <p className="label">{heading}</p>}
      {transcriptOnly && <p className="mode-badge" role="note">基于转写文本，未做声学分析</p>}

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

      {(criteriaTransitions.length > 0 || quoteDiff.length > 0) && (
        <div className="fb-section cmp-box" aria-label="与上一版对照">
          <p className="label">🔄 与上一版对照（Before → After）</p>
          {criteriaTransitions.length > 0 && (
            <div className="cmp-list">
              {criteriaTransitions.map((tr, i) => (
                <div className={`cmp-row${tr.changed ? ' changed' : ''}`} key={i}>
                  <span className="cmp-label">{tr.label}</span>
                  <span className="cmp-arrow">
                    <span className={`crit-badge crit-${STATE_META[tr.from].cls}`}>{STATE_META[tr.from].icon} {STATE_META[tr.from].label}</span>
                    <span> → </span>
                    <span className={`crit-badge crit-${STATE_META[tr.to].cls}`}>{STATE_META[tr.to].icon} {STATE_META[tr.to].label}</span>
                  </span>
                </div>
              ))}
            </div>
          )}
          {quoteDiff.length > 0 && (
            <div className="ws-diff" lang="en" aria-label="原话前后词级差异">
              {quoteDiff.map((op, i) =>
                op.type === 'del' ? <del key={i} className="ws-del">{op.text}</del>
                  : op.type === 'ins' ? <ins key={i} className="ws-ins">{op.text}</ins>
                    : <span key={i}>{op.text}</span>,
              ).reduce<React.ReactNode[]>((acc, el, i) => (i === 0 ? [el] : [...acc, ' ', el]), [])}
            </div>
          )}
        </div>
      )}

      {parsed.quote && (
        <div className="fb-section">
          <div className="fb-quote-head">
            <p className="label">你的原话引文</p>
            {onFlagAsr && (
              <button type="button" className="sl-link" onClick={() => setAsrOpen(v => !v)}>
                {asrFlagSaved ? '✓ 已标记听写偏差' : '有机器听错的词？'}
              </button>
            )}
          </div>
          <blockquote className="fb-quote" lang="en">{parsed.quote}</blockquote>
          {asrOpen && onFlagAsr && (
            <div className="asr-flag-box">
              <p className="sl-hint">如 Whisper 把 IT 术语或数字听错（如 `3 p.m.` → `3 .m.`），可记下偏差以便后续优化；不会篡改本次评审证据。</p>
              <div className="asr-flag-row">
                <input
                  value={asrNote}
                  maxLength={240}
                  onChange={e => setAsrNote(e.target.value)}
                  placeholder="例如：我说的是 3 p.m.，转写成了 3 .m."
                  aria-label="记录机器听错的词"
                />
                <button
                  type="button"
                  className="btn sm"
                  disabled={!asrNote.trim()}
                  onClick={() => {
                    onFlagAsr(asrNote.trim());
                    setAsrNote('');
                    setAsrOpen(false);
                  }}
                >
                  保存标记
                </button>
              </div>
            </div>
          )}
          {asrFlagSaved && <p className="sl-hint">已记录你的听写偏差备注：{asrFlagSaved}</p>}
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
          <div className="fb-next-head">
            <p className="label">🎯 下一步 · 只练这 1 个微动作</p>
            <button type="button" className="btn sm" onClick={() => setDrillOpen(v => !v)}>
              {drillOpen ? '收起 10 秒微练' : '🎙 立即 10 秒跟练这一句'}
            </button>
          </div>
          <p className="fb-next-body">{parsed.nextStep}</p>

          {drillOpen && (
            <div className="micro-drill" aria-label="10秒原位微练">
              <p className="sl-hint">即时肌肉记忆闭环：只练上面这 1 句话，录完立刻与原版自听对比（本地即时回听，不消耗排队等待）。</p>
              <SessionRecorder
                limit={15}
                clip={drillBlob}
                disabled={false}
                heading="10 秒微练录音"
                stopRequestRef={drillStopRef}
                onClip={blob => setDrillBlob(blob)}
                onActive={() => {}}
                onDiscard={() => setDrillBlob(null)}
              />
              {drillUrl && (
                <div className="micro-compare" aria-label="微练前后对比">
                  <div className="micro-col">
                    <span className="label">本次微练版（刚录）</span>
                    <audio controls preload="none" src={drillUrl} />
                  </div>
                  {clipId && (
                    <div className="micro-col">
                      <span className="label">原提交版（对照）</span>
                      <audio controls preload="none" src={`/api/workplace/recording?id=${encodeURIComponent(clipId)}`} />
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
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
