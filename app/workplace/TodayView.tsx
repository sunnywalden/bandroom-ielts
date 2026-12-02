'use client';
// V3 F1 Today Home: 1 recommended today's task + 5-min pre-meeting rehearsal +
// starter onboarding + weekly rehearsal pack, free of full-catalog clutter.
import type { WorkplaceScenario } from '@/lib/workplace/scenario';
import StarterQuiz from './StarterQuiz';
import {
  WORKPLACE_LEVEL_ZH,
  WORKPLACE_ROLE_ZH,
  WORKPLACE_SURFACE_ZH,
  computeWeeklyMinutesPlan,
  type PhrasebookEntry,
  type RecentAttempt,
  type WeeklyAssignment,
} from './workplace-types';
import type { WorkplaceProfileData } from '@/lib/workplace/profile-shared';

export default function TodayView({
  scenarios,
  profile,
  role,
  practicedSet,
  recentAttempts,
  duePhrases = [],
  weeklyAssignments,
  recommendedWeekly,
  heroScenario,
  showQuiz,
  quizBusy,
  onSaveQuiz,
  onDismissQuiz,
  onOpenScenario,
  onOpenQuickPrep,
  onOpenLibrary,
  onOpenPhrasebook,
  onOpenProgress,
  onResumeAttempt,
  onMarkPhraseReviewed,
}: {
  scenarios: WorkplaceScenario[];
  profile: WorkplaceProfileData;
  role: string;
  practicedSet: Set<string>;
  recentAttempts: RecentAttempt[];
  duePhrases?: PhrasebookEntry[];
  weeklyAssignments: WeeklyAssignment[];
  recommendedWeekly: WorkplaceScenario[];
  heroScenario: WorkplaceScenario | null;
  showQuiz: boolean;
  quizBusy?: boolean;
  onSaveQuiz: (vals: { roleLens: WorkplaceScenario['roleLens']; startLevel: NonNullable<WorkplaceScenario['level']>; weeklyMinutes: number }) => Promise<void> | void;
  onDismissQuiz: () => void;
  onOpenScenario: (s: WorkplaceScenario) => void;
  onOpenQuickPrep: (s: WorkplaceScenario) => void;
  onOpenLibrary: () => void;
  onOpenPhrasebook: () => void;
  onOpenProgress: () => void;
  onResumeAttempt: (a: RecentAttempt) => void;
  onMarkPhraseReviewed?: (id: string) => void;
}) {
  const latest = recentAttempts[0];
  const latestScenario = latest ? scenarios.find(s => s.id === latest.scenarioId) : undefined;
  const pinnedItems = weeklyAssignments
    .map(a => scenarios.find(s => s.id === a.scenarioId))
    .filter((s): s is WorkplaceScenario => Boolean(s));
  const weeklyCards = pinnedItems.length > 0 ? pinnedItems : recommendedWeekly;
  const minutesPlan = computeWeeklyMinutesPlan(
    profile.weeklyMinutes,
    scenarios,
    practicedSet,
    profile.roleLens ?? role,
    profile.startLevel,
  );

  return (
    <div className="today-wrap">
      {showQuiz && (
        <StarterQuiz
          initialRole={profile.roleLens ?? role}
          initialLevel={profile.startLevel}
          initialMinutes={profile.weeklyMinutes}
          busy={quizBusy}
          onSave={onSaveQuiz}
          onDismiss={onDismissQuiz}
        />
      )}

      {scenarios.length === 0 ? (
        <div className="panel" role="status">
          <p className="label">内容同步中</p>
          <p className="note" style={{ marginTop: 0 }}>
            内容库正在同步（全局场景目录尚未完成导入）。你可以先在「上会句库」或「设置」检查个人偏好，稍后刷新再试。
          </p>
        </div>
      ) : (
        <>
          {latest && latestScenario && (
            <div className="resume-bar" role="region" aria-label="继续上次排练">
              <div>
                <span className="resume-tag">继续上次</span>
                <b>{WORKPLACE_SURFACE_ZH[latestScenario.surface] ?? latestScenario.surface}</b>
                <span className="resume-meta"> · {WORKPLACE_ROLE_ZH[latestScenario.roleLens] ?? latestScenario.roleLens}</span>
              </div>
              <div className="resume-actions">
                <button type="button" className="btn sm" onClick={() => onResumeAttempt(latest)}>
                  {latest.attemptId ? '查看上次反馈' : '继续练这个场景'}
                </button>
              </div>
            </div>
          )}

          {heroScenario && (
            <section className="panel today-hero" aria-label="今日主推排练">
              <div className="sc-head">
                <div>
                  <p className="label">
                    🎯 今日 1 项推荐 · {profile.startLevel === 'starter' ? '零基础热身优先' : '按当前角色匹配'}
                  </p>
                  <h2 style={{ fontSize: 20, margin: '4px 0' }}>
                    {WORKPLACE_SURFACE_ZH[heroScenario.surface] ?? heroScenario.surface}
                  </h2>
                  <p className="sub" style={{ marginBottom: 6 }}>
                    {WORKPLACE_ROLE_ZH[heroScenario.roleLens] ?? heroScenario.roleLens}
                    {heroScenario.level && <> · {WORKPLACE_LEVEL_ZH[heroScenario.level] ?? heroScenario.level}</>}
                    {heroScenario.estMinutes && <> · 约 {heroScenario.estMinutes} 分钟</>}
                    {practicedSet.has(heroScenario.id) && <> · 已练过</>}
                  </p>
                </div>
              </div>
              <p style={{ margin: '0 0 12px', fontSize: 14 }}>{heroScenario.situation.zh}</p>
              <div className="btnrow">
                <button type="button" className="btn" onClick={() => onOpenScenario(heroScenario)}>
                  开始今日场景 →
                </button>
                <button type="button" className="btn ghost" onClick={() => onOpenQuickPrep(heroScenario)}>
                  ⚡ 5 分钟排练（会前热身）
                </button>
              </div>
            </section>
          )}

          {weeklyCards.length > 0 && (
            <section className="weekly-bar" aria-label="本周排练包">
              <div className="weekly-head">
                <div className="weekly-title">
                  <span className="resume-tag">{pinnedItems.length ? '本周已选' : '本周建议 3 项'}</span>
                  <b>由浅入深循序排练（按周预算 {minutesPlan.plannedMinutes} / {minutesPlan.targetMinutes} 分钟编排 {minutesPlan.items.length} 场）</b>
                </div>
                <button type="button" className="btn ghost sm" onClick={onOpenLibrary}>
                  去场景库筛选全部 →
                </button>
              </div>
              <div className="weekly-grid">
                {weeklyCards.slice(0, 3).map(s => (
                  <div className="wcard" key={s.id}>
                    <div className="wcard-top">
                      <b>{WORKPLACE_SURFACE_ZH[s.surface] ?? s.surface}</b>
                      {s.level && <span className={`lv lv-${s.level}`}>{WORKPLACE_LEVEL_ZH[s.level] ?? s.level}</span>}
                    </div>
                    <span className="resume-meta">{WORKPLACE_ROLE_ZH[s.roleLens] ?? s.roleLens} · 约 {s.estMinutes ?? 5} 分钟</span>
                    <div className="wcard-ops">
                      <button type="button" className="btn sm" onClick={() => onOpenScenario(s)}>进入排练</button>
                      <button type="button" className="btn ghost sm" onClick={() => onOpenQuickPrep(s)}>5 分钟排练</button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {duePhrases.length > 0 && (
            <section className="panel" aria-label="今日句库间隔复习提醒">
              <div className="weekly-head">
                <p className="label" style={{ margin: 0 }}>🔁 今日间隔复习 · 上会句库到期 {duePhrases.length} 句（1/3/7/14 天节奏）</p>
                <button type="button" className="btn ghost sm" onClick={onOpenPhrasebook}>打开全部句库</button>
              </div>
              <div className="pb-list" style={{ marginTop: 8 }}>
                {duePhrases.slice(0, 3).map(p => (
                  <div className="pb-row" key={p.id}>
                    <div className="pb-main">
                      <b lang="en">{p.en}</b>
                      {p.zh && <span className="pb-zh">{p.zh}</span>}
                    </div>
                    {onMarkPhraseReviewed && (
                      <div className="pb-actions">
                        <button type="button" className="btn sm" onClick={() => onMarkPhraseReviewed(p.id)}>
                          ✓ 记住了
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="cards" style={{ marginTop: 14 }}>
            <button type="button" className="scard" onClick={onOpenLibrary}>
              <span className="t">📚 浏览全部场景库</span>
              <span className="d">共 {scenarios.length} 个工作协作场景，支持角色与难度筛选</span>
            </button>
            <button type="button" className="scard" onClick={onOpenPhrasebook}>
              <span className="t">📌 上会句库</span>
              <span className="d">明天开会前 1 分钟复制/试听收藏的实用英文表达</span>
            </button>
            <button type="button" className="scard" onClick={onOpenProgress}>
              <span className="t">📊 成长轨迹与复盘</span>
              <span className="d">查看任务标准三态观察统计与主观信心记录</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}
