'use client';
// V3 A4: one client-side gate for every authenticated surface.
//
// Access (the edge) decides whether a request reaches the Worker; this gate
// decides what the browser shows when the Worker's identity resolution refuses
// the request. It never fetches catalog/progress data before the session is ok.
//
// The login/logout links are full-page navigations so the edge Access layer
// can challenge/clear the session. The return path is validated to a same-site
// relative path; absolute URLs, protocol-relative URLs and backslashes are
// rejected (open-redirect guard, REVIEW F04).
import { useEffect, useState, type ReactNode } from 'react';

export type SessionState =
  | 'ok'
  | 'login_required'
  | 'not_allowed'
  | 'pending_approval'
  | 'suspended'
  | 'identity_conflict'
  | 'service_unavailable';

export type SessionPayload = {
  state: SessionState;
  reason: string;
  user?: { emailMasked: string | null; role: 'learner' | 'admin' };
  entitlements?: { workplace: boolean; detectorSelfListen: boolean; contrastTts: boolean };
  consent?: { version: string | null; at: number | null; required: string; valid: boolean };
  expiresAt?: number | null;
};

/** Only a same-site relative path is accepted; anything else lands on `/`. */
export function safeReturnPath(value: string | null | undefined): string {
  if (!value) return '/';
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  if (value.includes('\\') || /[\u0000-\u001f]/.test(value)) return '/';
  return value;
}

export function accessLoginUrl(returnTo: string): string {
  return `/cdn-cgi/access/login?redirect_url=${encodeURIComponent(safeReturnPath(returnTo))}`;
}

export function accessLogoutUrl(): string {
  return '/cdn-cgi/access/logout';
}

export function currentReturnPath(): string {
  if (typeof window === 'undefined') return '/';
  return safeReturnPath(window.location.pathname + window.location.search);
}

const REASON_COPY: Record<SessionState, { title: string; body: string; action: 'login' | 'refresh' | 'none' }> = {
  ok: { title: '正在进入', body: '', action: 'none' },
  login_required: {
    title: '登录已过期，请重新登录后继续',
    body: '会话已过期或登录凭据无效。重新登录后会回到当前页面，未提交的草稿仍保留在本机。',
    action: 'login',
  },
  not_allowed: {
    title: '这个邮箱还没有开通职场英语',
    body: '请联系管理员开通后重试，或改用已开通的邮箱登录。',
    action: 'none',
  },
  pending_approval: {
    title: '已提交，等待管理员批准',
    body: '管理员批准后即可进入。可以稍后刷新状态，不需要重新提交申请。',
    action: 'refresh',
  },
  suspended: {
    title: '账号已暂停',
    body: '这个账号目前不能使用。请联系管理员了解原因；已有记录会按隐私政策保留。',
    action: 'none',
  },
  identity_conflict: {
    title: '这个登录方式还没绑定到已有账号',
    body: '同一邮箱已存在另一种登录方式。为保护账号，不能用这个新身份直接进入；请联系管理员处理绑定。',
    action: 'none',
  },
  service_unavailable: {
    title: '登录服务暂时不可用',
    body: '配置或数据服务暂时不可用。请稍后重试；如果持续出现，请联系管理员。',
    action: 'refresh',
  },
};

async function readSession(): Promise<SessionPayload> {
  try {
    const response = await fetch('/api/session', { cache: 'no-store', redirect: 'manual' });
    const data = await response.json().catch(() => null) as SessionPayload | null;
    if (data && typeof data.state === 'string') return data;
    // Access intercepted the request (opaqueredirect) or returned HTML.
    return { state: 'login_required', reason: response.type === 'opaqueredirect' ? 'session_expired' : 'no_assertion' };
  } catch {
    return { state: 'service_unavailable', reason: 'network' };
  }
}

const EXPIRY_WARN_MS = 5 * 60_000;

export default function AuthGate({ children, surface = 'workspace' }: { children: ReactNode; surface?: 'workspace' | 'ielts' }) {
  const [session, setSession] = useState<SessionPayload | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  async function refresh() {
    setBusy(true);
    setSession(await readSession());
    setNow(Date.now());
    setBusy(false);
  }

  useEffect(() => { void refresh(); }, []);

  useEffect(() => {
    const expiresAt = session?.expiresAt;
    if (session?.state !== 'ok' || !expiresAt) return;
    const timer = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, [session?.state, session?.expiresAt]);

  if (!session) {
    return <div className={`auth-gate auth-gate-${surface}`} role="status" aria-live="polite">
      <section className="auth-card">
        <p className="auth-eyebrow">Bandroom</p>
        <h1>正在核对登录状态…</h1>
      </section>
    </div>;
  }

  if (session.state === 'ok') {
    const remaining = session.expiresAt ? session.expiresAt - now : null;
    const expiringSoon = remaining !== null && remaining > 0 && remaining <= EXPIRY_WARN_MS;
    const expired = remaining !== null && remaining <= 0;
    return <>
      {(expiringSoon || expired) && (
        <div className="auth-expiry-warn" role="status">
          <span>
            {expired
              ? '登录会话已过期，提交或同步前请先重新登录（草稿仍保留在本机）。'
              : '登录会话将在 5 分钟内过期，请先保存当前录音与草稿，或提前续期。'}
          </span>
          <a className="auth-expiry-link" href={accessLoginUrl(currentReturnPath())}>重新登录续期</a>
        </div>
      )}
      {children}
    </>;
  }

  const copy = REASON_COPY[session.state] ?? REASON_COPY.service_unavailable;
  const email = session.user?.emailMasked;
  const supportPayload = JSON.stringify({
    reason: session.reason ?? session.state,
    surface,
    requestId: 'req-' + String(now).slice(-8),
  });
  return <div className={`auth-gate auth-gate-${surface}`} role="region" aria-label="登录状态">
    <section className="auth-card">
      <p className="auth-eyebrow">Bandroom · {surface === 'ielts' ? '雅思备考' : '职场英语'}</p>
      <h1>{copy.title}</h1>
      {email && <p className="auth-email">当前登录：{email}</p>}
      <p>{copy.body}</p>
      <div className="auth-actions">
        {copy.action === 'login' && <a className="auth-primary" href={accessLoginUrl(currentReturnPath())}>重新登录</a>}
        {copy.action === 'refresh' && <button type="button" className="auth-primary" disabled={busy} onClick={() => void refresh()}>{busy ? '正在刷新…' : '刷新状态'}</button>}
        {copy.action === 'none' && <button type="button" className="auth-primary" disabled={busy} onClick={() => void refresh()}>{busy ? '正在刷新…' : '刷新状态'}</button>}
        {session.state !== 'service_unavailable' && <a className="auth-secondary" href={accessLogoutUrl()}>用其他邮箱登录</a>}
        <a className="auth-secondary" href="/">返回首页</a>
      </div>
      {email && copy.action !== 'login' && <p className="auth-hint">把上面的邮箱提供给管理员时可以只说首字母和域名；完整地址只在这台浏览器里显示。</p>}
      <details style={{ marginTop: 14, fontSize: 12, color: '#5a695f' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 600 }}>报告问题（仅含故障原因与追踪号，不含邮箱）</summary>
        <p style={{ marginTop: 6, marginBottom: 4 }}>请将下方脱敏信息反馈给管理员：</p>
        <code style={{ display: 'block', padding: '6px 8px', background: '#f7f6f3', borderRadius: 6, userSelect: 'all' }}>{supportPayload}</code>
      </details>
    </section>
  </div>;
}
