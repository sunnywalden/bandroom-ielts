'use client';
// V3 F3: Honest workplace progress + Role progression path (已完成/进行中/建议下一步).
import type { WorkplaceScenario } from '@/lib/workplace/scenario';
import {
  READINESS_META,
  WORKPLACE_ROLE_ZH,
  WORKPLACE_SURFACE_ZH,
  computeRoleProgressionPath,
  type ReadinessEntry,
  type RecentAttempt,
  type WorkplaceProgressSummary,
} from './workplace-types';

export default function ProgressView({
  progressSummary,
  recentAttempts,
  readinessList,
  scenarios,
  role = 'all',
  practicedSet = new Set<string>(),
  onOpenScenario,
  onOpenRecentFeedback,
}: {
  progressSummary: WorkplaceProgressSummary;
  recentAttempts: RecentAttempt[];
  readinessList: ReadinessEntry[];
  scenarios: WorkplaceScenario[];
  role?: string;
  practicedSet?: Set<string>;
  onOpenScenario?: (sc: WorkplaceScenario) => void;
  onOpenRecentFeedback: (item: RecentAttempt) => void;
}) {
  const pathSteps = computeRoleProgressionPath(scenarios, role, practicedSet);

  return (
    <div className="prog-wrap" role="region" aria-label="职场排练历史与诚实进度">
      <div className="prog-kpis">
        <div className="panel prog-kpi"><span className="label">已提交排练</span><b>{progressSummary.totalAttempts}</b><small>可核对尝试次数</small></div>
        <div className="panel prog-kpi"><span className="label">覆盖协作面</span><b>{progressSummary.uniqueSurfaces}</b><small>已练工作场景种类</small></div>
        <div className="panel prog-kpi"><span className="label">收藏上会句</span><b>{progressSummary.phrasebookCount}</b><small>个人可复用句式</small></div>
        <div className="panel prog-kpi"><span className="label">自评敢上场</span><b>{progressSummary.readinessCount ? `${progressSummary.readyOrNotesCount}/${progressSummary.readinessCount}` : '—'}</b><small>主观信心自评（非分数）</small></div>
      </div>

      {pathSteps.length > 0 && (
        <div className="panel" role="region" aria-label="角色成长路线图">
          <p className="label">🗺 角色成长路线图（{role === 'all' ? '全部角色' : WORKPLACE_ROLE_ZH[role] ?? role} · 循序解锁）</p>
          <div className="path-grid">
            {pathSteps.map(step => {
              const target = step.suggestedId ? scenarios.find(s => s.id === step.suggestedId) : undefined;
              const cls = step.status === '已完成' ? 'done' : step.status === '进行中' ? 'active' : '';
              return (
                <div className={`path-rung ${cls}`} key={step.level}>
                  <div className="wcard-top">
                    <b>{step.label}</b>
                    <span className={`mode-badge${step.status === '进行中' ? ' meet' : ''}`}>{step.status}</span>
                  </div>
                  <span className="resume-meta">已完成 {step.completed} / {step.total} 个场景</span>
                  {target && onOpenScenario && (
                    <button type="button" className="btn ghost sm" style={{ marginTop: 4 }} onClick={() => onOpenScenario(target)}>
                      练：{WORKPLACE_SURFACE_ZH[target.surface] ?? target.surface}
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="panel">
        <p className="label">按协作面汇总（诚实可观察统计 · 不映射语言考试分数）</p>
        {progressSummary.bySurface.length === 0 ? (
          <p className="note">尚无职场排练记录。完成任意场景排练后，此处将按协作面汇总任务标准观察与你的主观就绪度。</p>
        ) : (
          <div className="prog-table">
            {progressSummary.bySurface.map(row => (
              <div className="prog-row" key={row.surface}>
                <div>
                  <b>{WORKPLACE_SURFACE_ZH[row.surface] ?? row.surface}</b>
                  <span className="resume-meta"> · {row.attempts} 次排练</span>
                </div>
                <div className="prog-badges">
                  {(row.observed + row.partial + row.unobserved) > 0 && (
                    <span className="mode-badge">✓ {row.observed} · ◐ {row.partial} · ○ {row.unobserved}</span>
                  )}
                  {row.latestReadiness && (
                    <span className={`ready-pill ${READINESS_META[row.latestReadiness].cls}`}>
                      自评：{READINESS_META[row.latestReadiness].short}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel">
        <p className="label">最近排练档案（点击回看证据与录音）</p>
        {recentAttempts.length === 0 ? (
          <p className="note">暂无历史排练记录。</p>
        ) : (
          <div className="prog-table">
            {recentAttempts.map((item, idx) => {
              const sc = scenarios.find(s => s.id === item.scenarioId);
              const rEntry = item.attemptId ? readinessList.find(r => r.attemptId === item.attemptId) : undefined;
              return (
                <div className="prog-row" key={item.attemptId || `${item.scenarioId}-${idx}`}>
                  <div>
                    <b>{WORKPLACE_SURFACE_ZH[item.surface || sc?.surface || item.scenarioId] ?? item.scenarioId}</b>
                    <span className="resume-meta"> · {WORKPLACE_ROLE_ZH[item.roleLens || sc?.roleLens || ''] ?? ''} · {item.at.slice(0, 10)}</span>
                  </div>
                  <div className="prog-badges">
                    {rEntry && <span className={`ready-pill ${READINESS_META[rEntry.level].cls}`}>{READINESS_META[rEntry.level].short}</span>}
                    {sc && (
                      <button type="button" className="btn ghost sm" onClick={() => onOpenRecentFeedback(item)}>
                        {item.attemptId ? '查看反馈' : '进入场景'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
