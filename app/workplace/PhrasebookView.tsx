'use client';
import type { WorkplaceScenario } from '@/lib/workplace/scenario';
import { WORKPLACE_ROLE_ZH, WORKPLACE_SURFACE_ZH, type PhrasebookEntry } from './workplace-types';

export default function PhrasebookView({
  phrasebook,
  scenarios,
  copiedKey,
  onCopyText,
  onOpenScenario,
  onRemovePhrase,
}: {
  phrasebook: PhrasebookEntry[];
  scenarios: WorkplaceScenario[];
  copiedKey: string;
  onCopyText: (key: string, textVal: string) => Promise<void>;
  onOpenScenario: (sc: WorkplaceScenario) => void;
  onRemovePhrase: (id: string) => void;
}) {
  return (
    <div className="panel" role="region" aria-label="我的上会句库">
      <p className="label">📌 我的上会句库 · 明天开会前 1 分钟速览</p>
      {phrasebook.length === 0 ? (
        <p className="note">还没有收藏句式。在任意场景的「① 学短语与语气」里点 ☆ 即可收藏到你的上会小抄。</p>
      ) : (
        <div className="pb-list">
          {phrasebook.map(p => {
            const sc = scenarios.find(s => s.id === p.scenarioId);
            return (
              <div className="pb-row" key={p.id}>
                <div className="pb-main">
                  <div className="pb-tags">
                    <span className="mode-badge stage-use">{WORKPLACE_SURFACE_ZH[p.surface] ?? p.surface}</span>
                    <span className="mode-badge">{WORKPLACE_ROLE_ZH[p.roleLens] ?? p.roleLens}</span>
                    {p.rung && <span className={`step ${p.rung === 'direct' ? 'd' : p.rung === 'softened' ? 's' : 'p'}`}>{p.rung}</span>}
                  </div>
                  <b lang="en">{p.en}</b>
                  {p.zh && <span className="pb-zh">{p.zh}</span>}
                </div>
                <div className="pb-actions">
                  <button type="button" className="icon-btn" onClick={() => void onCopyText(p.id, p.en)}>
                    {copiedKey === p.id ? '已复制 ✓' : '📋 复制'}
                  </button>
                  {sc && <button type="button" className="icon-btn" onClick={() => onOpenScenario(sc)}>去排练</button>}
                  <button type="button" className="icon-btn danger" onClick={() => onRemovePhrase(p.id)}>移除</button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
