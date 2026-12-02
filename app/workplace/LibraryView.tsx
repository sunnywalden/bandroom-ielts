'use client';
// V3 F1 Library View: tier-grouped full scenario catalog with URL-persisted role
// and difficulty filters (survives browser refresh & Back/Forward).
import { useState } from 'react';
import type { WorkplaceScenario } from '@/lib/workplace/scenario';
import {
  WORKPLACE_LEVEL_CHIPS,
  WORKPLACE_LEVEL_ZH,
  WORKPLACE_ROLE_CHIPS,
  WORKPLACE_ROLE_ZH,
  WORKPLACE_SURFACE_ZH,
} from './workplace-types';
import { sortTierScenarios } from './feedback-view';

const TIERS: { label: string; badge: string; cls: string; surfaces: string[] }[] = [
  { label: '高频日常', badge: 'DAILY', cls: 'daily', surfaces: ['standup', 'code-review', 'debug-help', 'async-message', 'handoff'] },
  { label: '常见协作与带团队', badge: 'CORE', cls: 'freq', surfaces: ['requirement-clarify', 'triage', 'kickoff', 'test-case-review', 'weekly-sync', 'customer-discovery', 'facilitation', 'dependency-sync', 'metric-storytelling', 'one-on-one', 'stakeholder-update'] },
  { label: '高风险推进与面试', badge: 'DEEP', cls: 'low', surfaces: ['demo', 'escalation', 'stakeholder-pushback', 'release-gate', 'postmortem', 'retro', 'performance-conversation', 'interview', 'self-intro', 'interview-recruiter-screen', 'interview-behavioral', 'interview-technical-explain', 'offer-negotiation', 'design-critique'] },
];

export function packStages(s: WorkplaceScenario): ('learn' | 'rehearse' | 'use')[] {
  const list: ('learn' | 'rehearse' | 'use')[] = ['learn'];
  if (s.tasks.some(t => t.kind === 'spoken-turn' || t.kind === 'conversation')) list.push('rehearse');
  if (s.tasks.some(t => t.kind === 'meeting' || t.kind === 'written-artifact')) list.push('use');
  return list;
}

export default function LibraryView({
  scenarios,
  role,
  level,
  practicedSet,
  onSetRole,
  onSetLevel,
  onOpenScenario,
  onOpenQuickPrep,
}: {
  scenarios: WorkplaceScenario[];
  role: string;
  level: string;
  practicedSet: Set<string>;
  onSetRole: (nextRole: string) => void;
  onSetLevel: (nextLevel: string) => void;
  onOpenScenario: (s: WorkplaceScenario) => void;
  onOpenQuickPrep: (s: WorkplaceScenario) => void;
}) {
  const [filtersExpanded, setFiltersExpanded] = useState(true);

  const visible = scenarios.filter(s => {
    const roleOk = role === 'all' || s.roleLens === role;
    const levelOk = level === 'all' || s.level === level;
    return roleOk && levelOk;
  });

  if (scenarios.length === 0) {
    return (
      <div className="panel" role="status">
        <p className="label">内容同步中</p>
        <p className="note" style={{ marginTop: 0 }}>
          内容库正在同步，暂无可用场景。请稍候刷新页面再试。
        </p>
      </div>
    );
  }

  return (
    <div className="lib-wrap">
      <div className="panel" style={{ padding: '14px 16px' }}>
        <div className="weekly-head">
          <span className="label" style={{ margin: 0 }}>
            筛选条件 · 共 {visible.length} 个场景
          </span>
          <button
            type="button"
            className="btn ghost sm"
            onClick={() => setFiltersExpanded(v => !v)}
          >
            {filtersExpanded ? '收起筛选' : '展开筛选'}
          </button>
        </div>

        {filtersExpanded && (
          <div style={{ marginTop: 10 }}>
            <div className="roles" role="group" aria-label="按角色筛选">
              {WORKPLACE_ROLE_CHIPS.map(r => (
                <button
                  key={r.key}
                  type="button"
                  className={`rchip${role === r.key ? ' on' : ''}`}
                  aria-pressed={role === r.key}
                  onClick={() => onSetRole(r.key)}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div className="roles levels" role="group" aria-label="按难度筛选">
              {WORKPLACE_LEVEL_CHIPS.map(lv => (
                <button
                  key={lv.key}
                  type="button"
                  className={`rchip lchip${level === lv.key ? ' on' : ''}`}
                  aria-pressed={level === lv.key}
                  onClick={() => onSetLevel(lv.key)}
                >
                  {lv.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {visible.length === 0 ? (
        <div className="panel" role="status">
          <p className="note" style={{ marginTop: 0 }}>
            当前筛选条件下暂无场景（例如部分角色暂无零基础热身包）。
          </p>
          <div className="btnrow">
            <button type="button" className="btn ghost sm" onClick={() => onSetLevel('all')}>查看全部难度</button>
            <button type="button" className="btn ghost sm" onClick={() => onSetRole('all')}>查看全部角色</button>
          </div>
        </div>
      ) : (
        TIERS.map(tier => {
          const items = sortTierScenarios(visible.filter(s => tier.surfaces.includes(s.surface)), tier.surfaces);
          if (!items.length) return null;
          return (
            <div key={tier.label}>
              <div className="tier-h">
                <span className={`badge ${tier.cls}`}>{tier.label}</span>
              </div>
              <div className="cards">
                {items.map(s => (
                  <button type="button" className="scard" key={s.id + s.version} onClick={() => onOpenScenario(s)}>
                    <div className="scard-top">
                      <span className="t">{WORKPLACE_SURFACE_ZH[s.surface] ?? s.surface}</span>
                      {practicedSet.has(s.id) && <span className="done-pill">已练过</span>}
                    </div>
                    <span className="d">
                      {WORKPLACE_ROLE_ZH[s.roleLens] ?? s.roleLens} · {s.tasks.length} 个任务
                      {s.estMinutes && <> · {s.estMinutes}m</>}
                      {s.level && <span className={`lv lv-${s.level}`}>{WORKPLACE_LEVEL_ZH[s.level] ?? s.level}</span>}
                    </span>
                    <span className="modes">
                      {packStages(s).map(st => (
                        <span key={st} className={`mode-badge stage-${st}`}>
                          {st === 'learn' ? '① 学短语' : st === 'rehearse'
                            ? `② 练 · ${s.tasks.some(t => t.kind === 'conversation') ? '独白+问答' : '独白'}`
                            : `③ 用 · ${[s.tasks.some(t => t.kind === 'meeting') && '会议', s.tasks.some(t => t.kind === 'written-artifact') && '写作'].filter(Boolean).join('+')}`}
                        </span>
                      ))}
                    </span>
                  </button>
                ))}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
