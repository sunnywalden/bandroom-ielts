'use client';
/* eslint-disable @next/next/no-html-link-for-pages -- Keep cross-track links consistent with TrackSwitcher and NavigationGuard. */

import { useEffect, useState } from 'react';
import { ArrowLeft, AudioLines, ChevronRight, Cloud } from 'lucide-react';
import AuthGate from '@/app/auth-gate';
import { Mark } from '@/app/art';
import PronunciationWorkbench from '@/app/pronunciation-workbench';
import { requestJSON } from '@/app/request-json';
import NavigationGuardModal from './NavigationGuard';
import TrackSwitcher from './TrackSwitcher';

function PronunciationRouteInner() {
  const [account, setAccount] = useState('');
  const [fromTrack] = useState<'ielts' | 'workplace' | 'home'>(() => {
    if (typeof window === 'undefined') return 'home';
    const from = new URLSearchParams(window.location.search).get('from');
    return from === 'ielts' || from === 'workplace' || from === 'home' ? from : 'home';
  });
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    requestJSON<{ account?: string }>('/api/state', { cache: 'no-store' })
      .then(({ response, data }) => {
        if (!live) return;
        if (response.ok && data?.account) {
          setAccount(data.account);
        } else {
          setError('无法读取当前账号信息，请刷新页面后重试。');
        }
      })
      .catch(() => {
        if (live) setError('网络连接异常，请稍后重试。');
      });
    return () => { live = false; };
  }, []);

  const backHref = fromTrack === 'ielts' ? '/ielts' : fromTrack === 'workplace' ? '/workplace' : '/';
  const backLabel = fromTrack === 'ielts' ? '返回 IELTS 备考' : fromTrack === 'workplace' ? '返回 IT 商务英语' : '返回双轨总览';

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

        <div className="nav-label">SHARED STUDIO</div>
        <nav>
          <a href="/pronunciation" aria-current="page" className="nav-item selected">
            <AudioLines size={18} />
            发音实验室
          </a>
          <a href={backHref} className="nav-item">
            <ArrowLeft size={18} />
            {backLabel}
          </a>
        </nav>

        <div className="sidebar-bottom">
          <div className="sidebar-target">
            <span>SHARED LAB</span>
            <b>发音纠正</b>
            <small>IELTS 与 IT 商务共享</small>
          </div>
        </div>
      </aside>

      <div className="main-column">
        <header className="topbar" data-testid="app-topbar">
          <span className="crumb">
            <span>Bandroom</span>
            <ChevronRight size={13} />
            <span>共享能力</span>
            <ChevronRight size={13} />
            <b>发音实验室</b>
          </span>
          <span className="mobile-brand">
            <span className="emblem small">
              <Mark />
            </span>
            Bandroom
          </span>
          <span className="sync">
            <Cloud size={15} /> 跨轨共享
          </span>
        </header>

        <div className="mobile-track-bar">
          <TrackSwitcher active="home" compact />
        </div>

        <main id="main">
          <a className="back" href={backHref}>
            <ArrowLeft size={16} />
            {backLabel}
          </a>
          <div className="page-intro">
            <div>
              <div className="eyebrow">
                <span className="kicker-line" />
                SHARED STUDIO · PRONUNCIATION LAB
              </div>
              <h1>跨轨发音实验室</h1>
              <p>先练听辨（HVPT），再看构音动作与语调轮廓跟读。IELTS 与 IT 商务英语共同适用。</p>
            </div>
          </div>

          {error && <div className="alert" role="status">{error}</div>}
          {!error && !account && <div className="card pad">正在加载发音实验室…</div>}
          {account && <PronunciationWorkbench account={account} />}
        </main>

        <footer className="footer">
          <span>
            <Mark />
            Bandroom
          </span>
          <small>ENGLISH STUDIO · PRONUNCIATION LAB</small>
        </footer>
      </div>
      <NavigationGuardModal />
    </div>
  );
}

export default function PronunciationShell() {
  return (
    <AuthGate surface="ielts">
      <PronunciationRouteInner />
    </AuthGate>
  );
}
