'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Activity,
  AudioLines,
  Bookmark,
  BookOpen,
  ChevronRight,
  Cloud,
  LayoutDashboard,
  SlidersHorizontal,
} from 'lucide-react';
import { Mark } from '@/app/art';
import CrossTrackInbox from './CrossTrackInbox';
import NavigationGuardModal from './NavigationGuard';
import TrackSwitcher from './TrackSwitcher';

const WORKPLACE_NAV = [
  { href: '/workplace', label: '今日推荐', Icon: LayoutDashboard, exact: true },
  { href: '/workplace/library', label: '场景库', Icon: BookOpen, exact: false },
  { href: '/workplace/phrasebook', label: '上会句库', Icon: Bookmark, exact: false },
  { href: '/workplace/progress', label: '成长与复盘', Icon: Activity, exact: false },
] as const;

function currentCrumb(pathname: string): string {
  if (pathname === '/workplace') return '今日推荐';
  if (pathname.startsWith('/workplace/library')) return '场景库';
  if (pathname.startsWith('/workplace/phrasebook')) return '上会句库';
  if (pathname.startsWith('/workplace/progress')) return '成长与复盘';
  if (pathname.startsWith('/workplace/settings')) return '偏好设置';
  if (pathname.startsWith('/workplace/feedback/')) return '排练反馈';
  if (pathname.startsWith('/workplace/s/')) {
    if (pathname.endsWith('/quick')) return '5 分钟排练';
    if (pathname.endsWith('/practice')) return '实战演练';
    return '场景详情';
  }
  return '职场排练';
}

export default function WorkplaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname() || '/workplace';
  const crumbLabel = currentCrumb(pathname);
  const isSettings = pathname.startsWith('/workplace/settings');

  return (
    <div className="app-shell is-biz-shell" data-testid="app-shell">
      <aside className="side" aria-label="主导航">
        <Link className="brand" href="/workplace">
          <div className="emblem is-biz">
            <Mark />
          </div>
          <span>
            <b>Bandroom</b>
            <small>IT BUSINESS TRACK</small>
          </span>
        </Link>

        <TrackSwitcher active="workplace" />

        <div className="nav-label">IT 商务英语</div>
        <nav>
          {WORKPLACE_NAV.map(({ href, label, Icon, exact }) => {
            const selected = exact
              ? pathname === href || pathname.startsWith('/workplace/s/') || pathname.startsWith('/workplace/feedback/')
              : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={selected ? 'page' : undefined}
                className={`nav-item${selected ? ' selected biz-accent' : ''}`}
              >
                <Icon size={18} />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="nav-label">SHARED STUDIO</div>
        <nav>
          <Link href="/pronunciation?from=workplace" className="nav-item">
            <AudioLines size={18} />
            发音实验室
          </Link>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-target is-biz">
            <span>WORKPLACE TRACK</span>
            <b>IT 商务英语</b>
            <small>会前 5 分钟排练 · 真实协作场景</small>
          </div>
          <Link
            href="/workplace/settings"
            aria-current={isSettings ? 'page' : undefined}
            className={`nav-item${isSettings ? ' selected biz-accent' : ''}`}
          >
            <SlidersHorizontal size={17} />
            偏好设置
          </Link>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar" data-testid="app-topbar">
          <span className="crumb">
            <span>Bandroom</span>
            <ChevronRight size={13} />
            <span>IT 商务英语</span>
            <ChevronRight size={13} />
            <b>{crumbLabel}</b>
          </span>
          <span className="mobile-brand">
            <span className="emblem small is-biz">
              <Mark />
            </span>
            Bandroom
          </span>
          <CrossTrackInbox />
          <span className="sync" aria-label="云端同步状态">
            <Cloud size={15} /> 进度已同步
          </span>
        </header>

        <div className="mobile-track-bar">
          <TrackSwitcher active="workplace" compact />
        </div>

        <nav className="mobile-nav" aria-label="职场英语导航">
          {WORKPLACE_NAV.map(({ href, label, Icon, exact }) => {
            const selected = exact ? pathname === href : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={selected ? 'page' : undefined}
                className={selected ? 'selected' : ''}
              >
                <Icon size={15} />
                {label}
              </Link>
            );
          })}
          <Link
            href="/workplace/settings"
            aria-current={isSettings ? 'page' : undefined}
            className={isSettings ? 'selected' : ''}
          >
            <SlidersHorizontal size={15} />
            设置
          </Link>
        </nav>

        <main id="main" className="wp-shell-main">
          {children}
        </main>

        <footer className="footer">
          <span>
            <Mark />
            Bandroom
          </span>
          <small>ENGLISH STUDIO · IT BUSINESS TRACK</small>
        </footer>
      </div>
      <NavigationGuardModal />
    </div>
  );
}
