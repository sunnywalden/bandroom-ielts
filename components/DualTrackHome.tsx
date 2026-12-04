'use client';
/* eslint-disable @next/next/no-html-link-for-pages -- Keep cross-track links resilient and consistent with TrackSwitcher. */

import { useEffect, useState } from 'react';
import {
  Activity,
  ArrowRight,
  AudioLines,
  BookOpen,
  Briefcase,
  ChevronRight,
  Cloud,
  LayoutDashboard,
  SlidersHorizontal,
} from 'lucide-react';
import AuthGate, { type SessionPayload } from '@/app/auth-gate';
import { Mark } from '@/app/art';
import { getLesson } from '@/app/curriculum';
import { english, labels, type Stage } from '@/app/ledger';
import { requestJSON } from '@/app/request-json';
import Studio from '@/app/studio';
import CrossTrackInbox from './CrossTrackInbox';
import NavigationGuardModal from './NavigationGuard';
import TrackSwitcher from './TrackSwitcher';

type HomeSnapshot = {
  account: string;
  displayName?: string;
  state?: {
    day?: number;
    stage?: Stage;
    finished?: boolean;
    completed?: number[];
    workplace?: {
      profile?: { role?: string };
      lastAttempt?: { scenarioId?: string; surface?: string };
      phrasebook?: Array<{ dueAt?: string }>;
      recentAttempts?: Array<{ scenarioId?: string }>;
    };
  } | null;
};

type GoalsSummary = {
  goals?: { overall?: number };
  weeklyMinutes?: { ieltsMinutes: number; workplaceMinutes: number };
};

type ProgressSummary = {
  points?: Array<{ speechRatio?: number | null; longPauseRatio?: number | null; selfListenWords?: number | null }>;
  legacyCount?: number;
};

const initialsOf = (name: string) => {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return 'L';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

function DualTrackOverviewInner() {
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [snap, setSnap] = useState<HomeSnapshot | null>(null);
  const [goals, setGoals] = useState<GoalsSummary | null>(null);
  const [progress, setProgress] = useState<ProgressSummary | null>(null);
  const [showNote, setShowNote] = useState(false);
  const [mountedAt] = useState(() => Date.now());

  useEffect(() => {
    let live = true;
    Promise.all([
      requestJSON<SessionPayload>('/api/session', { cache: 'no-store' }),
      requestJSON<HomeSnapshot>('/api/state', { cache: 'no-store' }),
      requestJSON<GoalsSummary>('/api/goals', { cache: 'no-store' }).catch(() => null),
      requestJSON<ProgressSummary>('/api/speaking/progress', { cache: 'no-store' }).catch(() => null),
    ]).then(([sRes, stRes, gRes, pRes]) => {
      if (!live) return;
      if (sRes.response.ok) setSession(sRes.data);
      if (stRes.response.ok) setSnap(stRes.data);
      if (gRes?.response.ok) setGoals(gRes.data);
      if (pRes?.response.ok) setProgress(pRes.data);
    });
    return () => { live = false; };
  }, []);

  // Single-track IELTS users land directly in IELTS Studio without extra clutter.
  if (session?.state === 'ok' && session.entitlements && !session.entitlements.workplace) {
    return <Studio />;
  }

  const day = snap?.state?.day ?? 12;
  const stage: Stage = snap?.state?.stage ?? 'speak';
  const finished = Boolean(snap?.state?.finished);
  const completedCount = snap?.state?.completed?.length ?? 0;
  const lessonTheme = getLesson(day)?.theme || `Day ${day}`;
  const overallTarget = goals?.goals?.overall ?? 8.5;

  const wp = snap?.state?.workplace;
  const duePhrases = (wp?.phrasebook ?? []).filter(
    (p) => !p.dueAt || Date.parse(p.dueAt) <= mountedAt,
  ).length;
  const practicedScenarios = new Set((wp?.recentAttempts ?? []).map((r) => r.scenarioId).filter(Boolean)).size;

  const ieltsMin = goals?.weeklyMinutes?.ieltsMinutes ?? 0;
  const wpMin = goals?.weeklyMinutes?.workplaceMinutes ?? 0;
  const totalMin = ieltsMin + wpMin;
  const ieltsPct = totalMin > 0 ? Math.round((ieltsMin / totalMin) * 100) : 50;

  const totalSamples = (progress?.points?.length ?? 0) + (progress?.legacyCount ?? 0);
  const latestRatio = progress?.points?.[0]?.speechRatio;
  const displayName = snap?.displayName || session?.user?.emailMasked || '学习者';

  return (
    <div className="app-shell" data-testid="app-shell">
      <aside className="side" aria-label="主导航">
        <a className="brand" href="/">
          <div className="emblem">
            <Mark />
          </div>
          <span>
            <b>Bandroom</b>
            <small>ENGLISH STUDIO</small>
          </span>
        </a>

        <TrackSwitcher active="home" />

        <div className="nav-label">DUAL WORKSPACE</div>
        <nav>
          <a href="/" aria-current="page" className="nav-item selected">
            <LayoutDashboard size={18} />
            双轨总览
          </a>
          <a href="/ielts" className="nav-item">
            <BookOpen size={18} />
            IELTS 备考
          </a>
          <a href="/workplace" className="nav-item">
            <Briefcase size={18} />
            IT 商务英语
          </a>
        </nav>

        <div className="nav-label">SHARED STUDIO</div>
        <nav>
          <a href="/pronunciation?from=home" className="nav-item">
            <AudioLines size={18} />
            发音实验室
          </a>
          <a href="/workplace/progress" className="nav-item">
            <Activity size={18} />
            职场成长复盘
          </a>
          <a href="/workplace/settings" className="nav-item">
            <SlidersHorizontal size={17} />
            偏好与隐私
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-target">
            <span>DUAL TRACK</span>
            <b>IELTS {overallTarget.toFixed(1)} · IT</b>
            <small>Day {day}/62 · 已练 {practicedScenarios} 场景</small>
          </div>
          <div className="profile" title={displayName}>
            <span>{initialsOf(displayName)}</span>
            <div>
              <b>{displayName}</b>
              <small>个人学习空间</small>
            </div>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar" data-testid="app-topbar">
          <span className="crumb">
            <span>Bandroom</span>
            <ChevronRight size={13} />
            <b>双轨总览</b>
          </span>
          <span className="mobile-brand">
            <span className="emblem small">
              <Mark />
            </span>
            Bandroom
          </span>
          <CrossTrackInbox />
          <span className="sync">
            <Cloud size={15} /> 进度已同步
          </span>
        </header>

        <div className="mobile-track-bar">
          <TrackSwitcher active="home" compact />
        </div>

        <main id="main" className="dual-home-main">
          <div className="page-intro">
            <div>
              <div className="eyebrow">
                <span className="kicker-line" />
                STUDY DESK · DUAL TRACK
              </div>
              <h1>今天练哪一条主线？</h1>
              <p>IELTS 备考与 IT 商务英语并列推进，跨轨共享发音实验室与批改记录。</p>
            </div>
          </div>

          <section className="dual-hero-grid" data-testid="dual-hero-grid">
            <article className="dual-hero ielts">
              <div className="dual-hero-top">
                <span className="hero-tag">
                  <i />
                  {finished ? 'IELTS · 本课已打卡' : 'IELTS 备考 · 进行中'}
                </span>
                <span>LESSON {String(day).padStart(2, '0')} / 62</span>
              </div>
              <div className="dual-hero-body">
                <div className="hero-over">{english[stage].toUpperCase()} LAB</div>
                <h2>{lessonTheme}</h2>
                <p>从当前小题继续，保留每一次独立作答与二稿修订记录。</p>
                <div className="dual-hero-actions">
                  <a className="hero-btn" href="/ielts">
                    {finished ? '进入 IELTS 工作台' : '继续 IELTS 练习'}
                    <ArrowRight size={16} />
                  </a>
                </div>
              </div>
              <div className="dual-hero-foot">
                <span>Day {day} · {labels[stage]}</span>
                <span>已打卡 {completedCount} / 62</span>
              </div>
            </article>

            <article className="dual-hero biz">
              <div className="dual-hero-top">
                <span className="hero-tag biz">
                  <i />
                  IT 商务英语 · 实战排练
                </span>
                <span>5 MIN QUICK PREP</span>
              </div>
              <div className="dual-hero-body">
                <div className="hero-over">WORKPLACE REHEARSAL</div>
                <h2>会前 5 分钟实战排练</h2>
                <p>聚焦站会、升级沟通、发布门禁与管理场景，直接练出敢说可复制的话术。</p>
                <div className="dual-hero-actions">
                  <a className="hero-btn biz" href="/workplace">
                    进入今日推荐
                    <ArrowRight size={16} />
                  </a>
                  <a className="dual-ghost-btn" href="/workplace/library">
                    浏览场景库
                  </a>
                </div>
              </div>
              <div className="dual-hero-foot">
                <span>到期句库 {duePhrases} 句</span>
                <span>已练 {practicedScenarios} 个场景</span>
              </div>
            </article>
          </section>

          <section className="dual-lower-grid">
            <div className="card pad">
              <div className="eyebrow">SHARED STUDIO</div>
              <h2 style={{ marginTop: 4 }}>跨轨发音实验室</h2>
              <p style={{ marginTop: 8 }}>
                IELTS 口语与 IT 商务英语会议排练共用同一套 Azure Speech 实时跟读与韵律校准引擎，独立路由不打断主线进度。
              </p>
              <div className="actions" style={{ marginTop: 16 }}>
                <a className="primary" href="/pronunciation?from=home">
                  打开发音实验室
                  <ArrowRight size={15} />
                </a>
                <a className="secondary" href="/workplace/phrasebook">
                  复习上会句库（{duePhrases} 到期）
                </a>
              </div>
            </div>

            <div className="card pad">
              <div className="eyebrow">THIS WEEK · CROSS-TRACK</div>
              <h2 style={{ marginTop: 4 }}>本周双轨投入与有效证据</h2>
              <div className="dual-split-bar" aria-label="本周双轨投入比例">
                <div className="dual-split-ielts" style={{ width: `${ieltsPct}%` }} />
                <div className="dual-split-biz" style={{ width: `${100 - ieltsPct}%` }} />
              </div>
              <div className="dual-legend">
                <span>IELTS <b>{ieltsMin} 分钟</b></span>
                <span>IT 商务 <b>{wpMin} 分钟</b></span>
              </div>
              <div className="dual-kpi-row">
                <div className="dual-kpi">
                  <span>口语累计样本</span>
                  <strong>{totalSamples}</strong>
                </div>
                <div className="dual-kpi">
                  <span>语音占比最近值</span>
                  <strong>{latestRatio === null || latestRatio === undefined ? '—' : `${Math.round(latestRatio * 100)}%`}</strong>
                </div>
              </div>
              <button
                type="button"
                className="text-btn"
                style={{ marginTop: 12 }}
                onClick={() => setShowNote((v) => !v)}
              >
                {showNote ? '收起口径说明' : '查看指标口径说明'}
              </button>
              {showNote && (
                <p className="muted" style={{ marginTop: 6 }}>
                  仅展示已有校准证据的有效指标，避免用 0 或未校准空项挤占首屏；两轨进度独立核算，不互相折算分数。
                </p>
              )}
            </div>
          </section>
        </main>

        <footer className="footer">
          <span>
            <Mark />
            Bandroom
          </span>
          <small>ENGLISH STUDIO · DUAL TRACK</small>
        </footer>
      </div>
      <NavigationGuardModal />
    </div>
  );
}

export default function DualTrackHome() {
  return (
    <AuthGate surface="ielts">
      <DualTrackOverviewInner />
    </AuthGate>
  );
}
