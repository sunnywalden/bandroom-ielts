'use client';
import type { WorkplaceScenario, WorkplaceTask } from '@/lib/workplace/scenario';
import { WORKPLACE_LEVEL_ZH, WORKPLACE_ROLE_ZH, WORKPLACE_SURFACE_ZH } from './workplace-types';

const STAGES: { key: 'learn' | 'rehearse' | 'use'; no: string; title: string; desc: string }[] = [
  { key: 'learn', no: '① 学', title: '短语与语气', desc: '先听顺关键句式、搭配和委婉阶梯，完成理解自测后再开口' },
  { key: 'rehearse', no: '② 练', title: '独白与对话', desc: '限时录制 30 秒口头输出或高频问答，直连语音证据反馈' },
  { key: 'use', no: '③ 用', title: '真实会议与写作', desc: '进入完整多角色会议模拟或职场异步写作修改闭环' },
];

export function taskStage(t: WorkplaceTask): 'learn' | 'rehearse' | 'use' {
  if (t.kind === 'clarify-mcq') return 'learn';
  if (t.kind === 'spoken-turn' || t.kind === 'conversation') return 'rehearse';
  return 'use';
}

export default function ScenarioView({
  scenario,
  weeklyBusy,
  weeklyNotice,
  pinnedWeekly,
  savedPhraseIds,
  copiedKey,
  playingKey,
  ttsLoadingKey,
  phraseKey,
  onPlayItemTts,
  onTogglePhraseSave,
  onCopyText,
  onOpenQuickPrep,
  onPinWeekly,
  onStartTask,
}: {
  scenario: WorkplaceScenario;
  weeklyBusy: boolean;
  weeklyNotice: string;
  pinnedWeekly: boolean;
  savedPhraseIds: Set<string>;
  copiedKey: string;
  playingKey: string | null;
  ttsLoadingKey: string | null;
  phraseKey: (id: string, en: string, rung?: string) => string;
  onPlayItemTts: (kind: 'phrase' | 'collocation' | 'register', idx: number, rung?: 'direct' | 'softened' | 'diplomatic') => Promise<void>;
  onTogglePhraseSave: (en: string, zh: string, rung?: 'direct' | 'softened' | 'diplomatic') => void;
  onCopyText: (key: string, textVal: string) => Promise<void>;
  onOpenQuickPrep: () => void;
  onPinWeekly: () => Promise<void>;
  onStartTask: (idx: number) => void;
}) {
  return (
    <>
      <div className="sc-head">
        <div>
          <h1>{WORKPLACE_SURFACE_ZH[scenario.surface] ?? scenario.surface}</h1>
          <p className="sub">
            {WORKPLACE_ROLE_ZH[scenario.roleLens] ?? scenario.roleLens}
            {scenario.level && <> · <span className={`lv lv-${scenario.level}`}>{WORKPLACE_LEVEL_ZH[scenario.level] ?? scenario.level}</span></>}
            {scenario.estMinutes && <> · 约 {scenario.estMinutes} 分钟</>}
            {' '}· {scenario.tasks.length} 项练习任务
          </p>
        </div>
        <div className="sc-quick-ops">
          <button type="button" className="btn sm" onClick={onOpenQuickPrep}>⚡ 5 分钟排练</button>
          <button
            type="button"
            className="btn ghost sm"
            disabled={weeklyBusy || pinnedWeekly}
            onClick={() => void onPinWeekly()}
          >
            {pinnedWeekly ? '✓ 已在本周排练包' : '+ 加入本周排练包'}
          </button>
        </div>
      </div>

      {weeklyNotice && <p className="sl-hint" role="status">{weeklyNotice}</p>}

      <div className="panel">
        <p className="label">情境简报</p>
        <div className="situation"><div>{scenario.situation.zh}</div><div className="en">{scenario.situation.en}</div></div>
      </div>

      <div className="panel">
        <p className="label">任务成功标准（观察实际表达行为，无考试分数映射）</p>
        <ul className="criteria">{scenario.successCriteria.map((c, i) => <li key={i}><span className="box">·</span>{c}</li>)}</ul>
      </div>

      {STAGES.map(st => {
        const entries = scenario.tasks.map((t, i) => ({ t, i })).filter(x => taskStage(x.t) === st.key);
        if (st.key !== 'learn' && entries.length === 0) return null;
        return (
          <div className="stage" key={st.key}>
            <div className="stage-h">
              <span className={`stage-no stage-${st.key}`}>{st.no}</span>
              <b>{st.title}</b>
              <span className="stage-desc">{st.desc}</span>
            </div>

            {st.key === 'learn' && (
              <>
                <div className="panel">
                  <p className="label">目标短语库（可试听、复制或收藏到上会句库）</p>
                  {scenario.phraseBank.map(([en, zh], i) => {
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
                            aria-label={saved ? `取消收藏 ${en}` : `收藏短语 ${en}`}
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
                </div>

                {scenario.collocations.length > 0 && (
                  <div className="panel">
                    <p className="label">常用搭配</p>
                    {scenario.collocations.map(([en, zh], i) => {
                      const ttsK = `item:${scenario.id}:${scenario.version}:collocation:${i}:`;
                      const pk = phraseKey(scenario.id, en);
                      const saved = savedPhraseIds.has(pk);
                      return (
                        <div className="phrase phrase-interactive" key={i}>
                          <div className="phrase-txt"><b lang="en">{en}</b><span>{zh}</span></div>
                          <div className="phrase-ops">
                            <button type="button" className="tts-btn" aria-label={`朗读搭配 ${en}`} aria-pressed={playingKey === ttsK}
                              disabled={ttsLoadingKey === ttsK} onClick={() => void onPlayItemTts('collocation', i)}>
                              {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                            </button>
                            <button type="button" className={`icon-btn${saved ? ' saved' : ''}`} aria-pressed={saved}
                              onClick={() => onTogglePhraseSave(en, zh)}>
                              {saved ? '★ 已藏' : '☆ 收藏'}
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {scenario.registerLadders.length > 0 && (
                  <div className="panel">
                    <p className="label">语气阶梯 · 三档对比（试听不同委婉度）</p>
                    {scenario.registerLadders.map((l, i) => (
                      <div key={i}>
                        {(['direct', 'softened', 'diplomatic'] as const).map(rung => {
                          const textVal = l[rung];
                          const ttsK = `item:${scenario.id}:${scenario.version}:register:${i}:${rung}`;
                          const pk = phraseKey(scenario.id, textVal, rung);
                          const saved = savedPhraseIds.has(pk);
                          const cls = rung === 'direct' ? 'd' : rung === 'softened' ? 's' : 'p';
                          return (
                            <div className="rung rung-interactive" key={rung}>
                              <span className={`step ${cls}`}>{rung}</span>
                              <span className="txt" lang="en">{textVal}</span>
                              <div className="phrase-ops">
                                <button type="button" className="tts-btn" aria-label={`朗读 ${rung} 语气`} aria-pressed={playingKey === ttsK}
                                  disabled={ttsLoadingKey === ttsK} onClick={() => void onPlayItemTts('register', i, rung)}>
                                  {ttsLoadingKey === ttsK ? '…' : playingKey === ttsK ? '⏸' : '▶'}
                                </button>
                                <button type="button" className={`icon-btn${saved ? ' saved' : ''}`} aria-pressed={saved}
                                  onClick={() => onTogglePhraseSave(textVal, `${WORKPLACE_SURFACE_ZH[scenario.surface] ?? scenario.surface} · ${rung}`, rung)}>
                                  {saved ? '★' : '☆'}
                                </button>
                                <button type="button" className="icon-btn" onClick={() => void onCopyText(pk, textVal)}>
                                  {copiedKey === pk ? '✓' : '📋'}
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}

            {entries.length > 0 && (
              <div className="panel">
                <p className="label">{st.key === 'learn' ? '理解自测' : st.key === 'rehearse' ? '排练任务' : '实战任务'}</p>
                <div className="btnrow">
                  {entries.map(({ t, i }) => t.kind === 'written-artifact'
                    ? <button key={i} className="btn" onClick={() => onStartTask(i)}>✍️ 异步写作 · {t.genre}</button>
                    : t.kind === 'spoken-turn'
                      ? <button key={i} className="btn" onClick={() => onStartTask(i)}>🎙 独白排练（{t.timeLimitSec}s）</button>
                      : t.kind === 'conversation'
                        ? <button key={i} className="btn" onClick={() => onStartTask(i)}>🎭 问答强化 · {t.title}（会议子模式）</button>
                        : t.kind === 'meeting'
                          ? <button key={i} className="btn" onClick={() => onStartTask(i)}>🏛 会议模拟 · {t.title}</button>
                          : <button key={i} className="btn ghost" onClick={() => onStartTask(i)}>📖 理解自测 · 澄清判断</button>)}
                </div>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
