'use client';
// V3 F1/E2: 3-click pre-meeting 5-minute rehearsal ("5 分钟排练" — no internal jargon).
import { useState, type MutableRefObject } from 'react';
import type { WorkplaceScenario } from '@/lib/workplace/scenario';
import type { QuickPrepCards } from '@/lib/workplace/quickprep';
import SessionRecorder from '@/app/speaking-recorder';
import { requestJSON } from '@/app/request-json';
import { WORKPLACE_ROLE_ZH, WORKPLACE_SURFACE_ZH } from './workplace-types';

export default function QuickPrepView({
  scenario,
  taskIndex,
  account,
  customTopic,
  customGoal,
  customRisk,
  customBlocked,
  customErrorMsg,
  onChangeTopic,
  onChangeGoal,
  onChangeRisk,
  onClearCustom,
  take,
  onTake,
  onDiscardTake,
  stopRequestRef,
  recordingId,
  uploading,
  uploadError,
  busy,
  pending,
  reviewStatusLine,
  savedPhraseIds,
  copiedKey,
  playingKey,
  ttsLoadingKey,
  phraseKey,
  onPlayItemTts,
  onTogglePhraseSave,
  onCopyText,
  onUploadVoice,
  onSubmitSpoken,
  onSwitchFullScenario,
  onBackHome,
}: {
  scenario: WorkplaceScenario;
  taskIndex: number;
  account: string;
  customTopic: string;
  customGoal: string;
  customRisk: string;
  customBlocked: boolean;
  customErrorMsg?: string;
  onChangeTopic: (v: string) => void;
  onChangeGoal: (v: string) => void;
  onChangeRisk: (v: string) => void;
  onClearCustom: () => void;
  take: Blob | null;
  onTake: (b: Blob) => void;
  onDiscardTake: () => void;
  stopRequestRef: MutableRefObject<(() => void) | null>;
  recordingId: string;
  uploading: boolean;
  uploadError: string;
  busy: boolean;
  pending: boolean;
  reviewStatusLine: string;
  savedPhraseIds: Set<string>;
  copiedKey: string;
  playingKey: string | null;
  ttsLoadingKey: string | null;
  phraseKey: (id: string, en: string, rung?: string) => string;
  onPlayItemTts: (kind: 'phrase' | 'collocation' | 'register', idx: number, rung?: 'direct' | 'softened' | 'diplomatic') => Promise<void>;
  onTogglePhraseSave: (en: string, zh: string, rung?: 'direct' | 'softened' | 'diplomatic') => void;
  onCopyText: (key: string, textVal: string) => Promise<void>;
  onUploadVoice: () => Promise<void>;
  onSubmitSpoken: () => Promise<void>;
  onSwitchFullScenario: () => void;
  onBackHome: () => void;
}) {
  const spTask = scenario.tasks[taskIndex];
  const spokenLimit = spTask?.kind === 'spoken-turn' ? spTask.timeLimitSec : 45;
  const spokenBrief = spTask?.kind === 'spoken-turn' ? spTask.brief : scenario.situation.en;

  const [tailored, setTailored] = useState<QuickPrepCards | null>(null);
  const [genBusy, setGenBusy] = useState(false);
  const [genError, setGenError] = useState('');

  const buildCheatText = () => {
    if (tailored) {
      return [
        `[${WORKPLACE_SURFACE_ZH[scenario.surface] ?? scenario.surface}] 5 分钟会前卡（主题：${tailored.brief.topic}）`,
        `开场一句：${tailored.openingLine}`,
        '高频句式：',
        ...tailored.keyPhrases.map(p => `- ${p}`),
        '可能被追问：',
        ...tailored.anticipateQuestions.map(q => `- ${q}`),
        `收尾保底句：${tailored.fallbackClose}`,
      ].join('\n');
    }
    return [
      `[${WORKPLACE_SURFACE_ZH[scenario.surface] ?? scenario.surface}] 5 分钟会前小抄`,
      ...scenario.phraseBank.slice(0, 3).map(([en, zh]) => `- ${en} (${zh})`),
      ...(scenario.registerLadders[0]?.diplomatic
        ? [`推荐得体表达: ${scenario.registerLadders[0].diplomatic}`]
        : []),
    ].join('\n');
  };

  async function generateTailoredCards() {
    if (genBusy) return;
    if (!customTopic.trim() || !customGoal.trim()) {
      setGenError('请至少填写「明天会议主题」和「希望带出的结论」。');
      return;
    }
    if (customBlocked) {
      setGenError(customErrorMsg || '请按脱敏规则调整会议背景后再生成。');
      return;
    }
    setGenBusy(true);
    setGenError('');
    try {
      const res = await requestJSON<QuickPrepCards & { error?: string; message?: string }>('/api/workplace/quickprep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify({
          scenarioId: scenario.id,
          scenarioVersion: scenario.version,
          customContext: {
            topic: customTopic.trim(),
            goal: customGoal.trim(),
            ...(customRisk.trim() ? { riskOrAsk: customRisk.trim() } : {}),
          },
        }),
      });
      if (res.response.ok && res.data.openingLine) {
        setTailored(res.data);
      } else {
        setGenError(res.data.message || '生成排练卡暂时不可用，请先使用下方固定短语排练。');
      }
    } catch {
      setGenError('网络连接异常，请直接使用下方通用核心句式排练。');
    } finally {
      setGenBusy(false);
    }
  }

  const cheatText = buildCheatText();
  const cheatKey = `qp-cheat:${scenario.id}`;

  return (
    <>
      <div className="sc-head">
        <div>
          <h1>⚡ 5 分钟排练 · {WORKPLACE_SURFACE_ZH[scenario.surface] ?? scenario.surface}</h1>
          <p className="sub">{WORKPLACE_ROLE_ZH[scenario.roleLens] ?? scenario.roleLens} · 会前 3 步快速准备：选句式 → 录 1 遍 → 带走小抄</p>
        </div>
        <div className="sc-quick-ops">
          <button type="button" className="btn ghost sm" onClick={onSwitchFullScenario}>进入完整场景</button>
          <button type="button" className="btn ghost sm" onClick={onBackHome}>返回今日</button>
        </div>
      </div>

      <div className="panel" role="region" aria-label="步骤一：填入脱敏背景生成定制开场或直接练核心 3 句">
        <p className="label">Step 1 · 会前定制背景（可选脱敏）与核心 3 句</p>
        <div className="custom-ctx-body" style={{ marginBottom: 14 }}>
          <p className="sl-hint">填入你要上的会（勿填真实人名、公司名或密码/Token），点一下即可生成贴合你会议的 5 分钟排练卡。</p>
          <label className="ctx-field">
            <span>明天会议或同步的主题 *</span>
            <input
              type="text"
              aria-label="自定义会议主题"
              maxLength={180}
              value={customTopic}
              onChange={e => onChangeTopic(e.target.value)}
              placeholder="例如：Payment release Go/No-Go with Backend Lead"
            />
          </label>
          <label className="ctx-field">
            <span>你希望达成的目标 / 带出的结论 *</span>
            <input
              type="text"
              aria-label="自定义会议目标"
              maxLength={180}
              value={customGoal}
              onChange={e => onChangeGoal(e.target.value)}
              placeholder="例如：Approve conditional go with Friday rollback checklist"
            />
          </label>
          <label className="ctx-field">
            <span>关键风险或需要对方拍板的事项（选填）</span>
            <input
              type="text"
              aria-label="自定义风险或请求"
              maxLength={180}
              value={customRisk}
              onChange={e => onChangeRisk(e.target.value)}
              placeholder="例如：One known cosmetic bug; rollback under 5m"
            />
          </label>
          {customBlocked && customErrorMsg && <p className="ctx-warn" role="alert">⚠ 脱敏校验未通过：{customErrorMsg}</p>}
          {!customBlocked && customTopic.trim() && customGoal.trim() && (
            <p className="ctx-ok" role="status">✓ 脱敏校验通过：可直接生成你的 5 分钟排练卡。</p>
          )}
          {genError && <p className="ctx-warn" role="alert">⚠ {genError}</p>}
          <div className="btnrow" style={{ marginTop: 4 }}>
            <button
              type="button"
              className="btn sm"
              disabled={genBusy || customBlocked}
              onClick={() => void generateTailoredCards()}
            >
              {genBusy ? '正在生成排练卡…' : '✨ 生成我的 5 分钟排练卡'}
            </button>
            {(customTopic || customGoal || customRisk) && (
              <button type="button" className="btn ghost sm" onClick={() => { onClearCustom(); setTailored(null); setGenError(''); }}>
                清空自填内容
              </button>
            )}
          </div>
        </div>

        {tailored && (
          <div className="panel" style={{ background: 'var(--teal-soft)', borderColor: 'var(--teal-line)' }}>
            <p className="label">
              定制排练卡（{tailored.source === 'cloud' ? '云端定制生成' : tailored.source === 'fallback' ? '智能模板兜底' : '本地结构化模板'}）
            </p>
            <p><b>推荐开场一句：</b><span lang="en">{tailored.openingLine}</span></p>
            <p className="label" style={{ marginTop: 10 }}>可能面临的追问：</p>
            <ul className="criteria">{tailored.anticipateQuestions.map((q, i) => <li key={i}><span className="box">?</span><span lang="en">{q}</span></li>)}</ul>
            <p style={{ marginTop: 8 }}><b>收尾确认句：</b><span lang="en">{tailored.fallbackClose}</span></p>
          </div>
        )}

        {scenario.phraseBank.slice(0, 3).map(([en, zh], i) => {
          const ttsK = `item:${scenario.id}:${scenario.version}:phrase:${i}:`;
          const pk = phraseKey(scenario.id, en);
          const saved = savedPhraseIds.has(pk);
          return (
            <div className="phrase phrase-interactive" key={i}>
              <div className="phrase-txt"><b lang="en">{en}</b><span>{zh}</span></div>
              <div className="phrase-ops">
                <button type="button" className="tts-btn" aria-label={`朗读短语 ${en}`} aria-pressed={playingKey === ttsK}
                  disabled={ttsLoadingKey === ttsK} onClick={() => void onPlayItemTts('phrase', i)}>
                  {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                </button>
                <button type="button" className={`icon-btn${saved ? ' saved' : ''}`} aria-pressed={saved}
                  onClick={() => onTogglePhraseSave(en, zh)}>
                  {saved ? '★ 已藏' : '☆ 收藏'}
                </button>
                <button type="button" className="icon-btn" onClick={() => void onCopyText(pk, en)}>
                  {copiedKey === pk ? '已复制' : '📋'}
                </button>
              </div>
            </div>
          );
        })}

        {scenario.registerLadders[0]?.diplomatic && (() => {
          const dip = scenario.registerLadders[0].diplomatic;
          const ttsK = `item:${scenario.id}:${scenario.version}:register:0:diplomatic`;
          const pk = phraseKey(scenario.id, dip, 'diplomatic');
          return (
            <div className="rung rung-interactive">
              <span className="step p">diplomatic</span>
              <span className="txt" lang="en">{dip}</span>
              <div className="phrase-ops">
                <button type="button" className="tts-btn" aria-label="朗读得体语气" aria-pressed={playingKey === ttsK}
                  disabled={ttsLoadingKey === ttsK} onClick={() => void onPlayItemTts('register', 0, 'diplomatic')}>
                  {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                </button>
                <button type="button" className="icon-btn" onClick={() => void onCopyText(pk, dip)}>
                  {copiedKey === pk ? '✓' : '📋'}
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {spTask?.kind === 'spoken-turn' && (
        <div className="panel" role="region" aria-label="步骤二：2 分钟热身开口">
          <p className="label">Step 2 · 2 分钟试说录音（提交后直连评审队列 · 限时 {spokenLimit} 秒）</p>
          <div className="template"><b>任务：</b>{spokenBrief}</div>
          <SessionRecorder
            limit={spokenLimit}
            clip={take}
            disabled={busy || uploading || pending}
            heading="录一遍上会核心发言"
            stopRequestRef={stopRequestRef}
            onClip={onTake}
            onActive={() => {}}
            onDiscard={onDiscardTake}
          />
          {take && !recordingId && (
            <div className="btnrow">
              <button className="btn" disabled={uploading || busy} onClick={() => void onUploadVoice()}>
                {uploading ? '正在上传录音…' : '确认使用这段录音'}
              </button>
            </div>
          )}
          {uploadError && <p className="state">{uploadError}</p>}
          {recordingId && <p className="state">✓ 录音已上传就绪，点击下方直接提交评审。</p>}
          {reviewStatusLine && <p className="wait-sub" role="status">{reviewStatusLine}</p>}
          <div className="btnrow">
            <button className="btn" disabled={busy || uploading || pending || !recordingId || customBlocked} onClick={() => void onSubmitSpoken()}>
              {busy ? '正在提交…' : '提交这段排练并获取反馈'}
            </button>
          </div>
        </div>
      )}

      <div className="panel" role="region" aria-label="步骤三：带走上会小抄">
        <div className="fb-next-head">
          <p className="label">Step 3 · 明天开会前 1 分钟速览小抄</p>
          <button type="button" className="btn sm" onClick={() => void onCopyText(cheatKey, cheatText)}>
            {copiedKey === cheatKey ? '✓ 已复制整张小抄' : '📋 一键复制小抄'}
          </button>
        </div>
        <pre className="qp-card" lang="en">{cheatText}</pre>
      </div>
    </>
  );
}
