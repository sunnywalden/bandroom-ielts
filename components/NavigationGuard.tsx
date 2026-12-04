'use client';

import { useEffect, useState } from 'react';

const RECORDING_KEY = '__bandroomActiveRecordingCount';

type GuardWindow = Window & {
  [RECORDING_KEY]?: number;
};

/**
 * Lightweight global recording guard registry so both IELTS and Workplace
 * recorders can signal active microphone capture without React context coupling.
 */
export function setBandroomRecordingActive(active: boolean) {
  if (typeof window === 'undefined') return;
  const w = window as GuardWindow;
  const cur = w[RECORDING_KEY] ?? 0;
  w[RECORDING_KEY] = Math.max(0, cur + (active ? 1 : -1));
}

export function isBandroomRecordingActive(): boolean {
  if (typeof window === 'undefined') return false;
  return ((window as GuardWindow)[RECORDING_KEY] ?? 0) > 0;
}

export function requestGuardedNavigation(href: string): boolean {
  if (typeof window === 'undefined') return true;
  if (!isBandroomRecordingActive()) return true;
  window.dispatchEvent(new CustomEvent('bandroom:nav-guard-request', { detail: { href } }));
  return false;
}

export default function NavigationGuardModal() {
  const [pendingHref, setPendingHref] = useState<string | null>(null);

  useEffect(() => {
    const onRequest = (event: Event) => {
      const detail = (event as CustomEvent<{ href?: string }>).detail;
      if (detail?.href) setPendingHref(detail.href);
    };
    window.addEventListener('bandroom:nav-guard-request', onRequest);
    return () => window.removeEventListener('bandroom:nav-guard-request', onRequest);
  }, []);

  if (!pendingHref) return null;

  const confirmLeave = () => {
    const target = pendingHref;
    setPendingHref(null);
    // Notify all active recorders to stop and release microphone tracks cleanly.
    window.dispatchEvent(new Event('bandroom:access-locked'));
    const w = window as GuardWindow;
    w[RECORDING_KEY] = 0;
    window.location.assign(target);
  };

  return (
    <div
      className="nav-guard-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="nav-guard-title"
      data-testid="nav-guard-modal"
    >
      <div className="nav-guard-card">
        <h3 id="nav-guard-title">正在录音中，确定切换页面吗？</h3>
        <p>
          检测到麦克风仍在采集音频。继续切换将安全停止当前录音并释放麦克风权限，已保存的草稿会保留在本机。
        </p>
        <div className="nav-guard-actions">
          <button
            type="button"
            className="secondary"
            onClick={() => setPendingHref(null)}
          >
            继续录音
          </button>
          <button
            type="button"
            className="primary nav-guard-danger"
            onClick={confirmLeave}
            data-testid="nav-guard-confirm"
          >
            停止并安全切换
          </button>
        </div>
      </div>
    </div>
  );
}
