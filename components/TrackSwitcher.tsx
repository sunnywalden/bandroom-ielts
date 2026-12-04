'use client';
/* eslint-disable @next/next/no-html-link-for-pages -- Plain anchors keep TrackSwitcher decoupled from Next router context in JSDOM harnesses. */

import type { MouseEvent } from 'react';
import { requestGuardedNavigation } from './NavigationGuard';

type Track = 'home' | 'ielts' | 'workplace';

/**
 * Equal-weight dual-track segmented switcher shared across Home, IELTS,
 * IT Business English, and Pronunciation shells.
 */
export default function TrackSwitcher({
  active,
  compact = false,
  showWorkplace = true,
  showHome = true,
}: {
  active: Track;
  compact?: boolean;
  showWorkplace?: boolean;
  showHome?: boolean;
}) {
  if (!showWorkplace) return null;

  const handleNav = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    if (!requestGuardedNavigation(href)) {
      e.preventDefault();
    }
  };

  return (
    <nav
      className={`track-switcher${compact ? ' is-compact' : ''}${showHome ? ' has-three' : ''}`}
      data-testid="track-switcher"
      aria-label="学习轨道切换"
    >
      {showHome && (
        <a
          href="/"
          aria-current={active === 'home' ? 'page' : undefined}
          className={`ts-link${active === 'home' ? ' active is-home' : ''}`}
          data-testid="track-link-home"
          onClick={(e) => handleNav(e, '/')}
        >
          <span>总览</span>
        </a>
      )}
      <a
        href="/ielts"
        aria-current={active === 'ielts' ? 'page' : undefined}
        className={`ts-link${active === 'ielts' ? ' active is-ielts' : ''}`}
        data-testid="track-link-ielts"
        onClick={(e) => handleNav(e, '/ielts')}
      >
        <i className="ts-dot ielts" aria-hidden="true" />
        <span>IELTS</span>
      </a>
      <a
        href="/workplace"
        aria-current={active === 'workplace' ? 'page' : undefined}
        className={`ts-link${active === 'workplace' ? ' active is-biz' : ''}`}
        data-testid="track-link-workplace"
        onClick={(e) => handleNav(e, '/workplace')}
      >
        <i className="ts-dot biz" aria-hidden="true" />
        <span>IT 商务</span>
      </a>
    </nav>
  );
}
