'use client';
// V3 G3: Read-only, content-blind Admin Operations Overview (/admin).
// Strictly fetches admin-scoped JSON telemetry and fails closed on 401/403.
import { useCallback, useEffect, useState } from 'react';
import { requestJSON } from '@/app/request-json';
import '@/app/workplace/workplace.css';

type TenantMetric = {
  userId: string;
  utcDay: string;
  queued: number;
  completed: number;
  failed: number;
  blocked: number;
  needsAttention: number;
  costMicroCny: number;
  audioBytes: number;
  oldestQueuedAt: number | null;
  lastActiveAt: number | null;
  updatedAt: number;
};

type QueueAlert = { userId: string; oldestQueuedAt: number; ageMs: number };
type CostUser = { userId: string; spentMicroCny: number };
type QueueRow = { userId: string; state: string; count: number };
type TenantUser = {
  userId: string;
  role: string;
  status: string;
  createdAt: number;
  updatedAt: number;
  emailNormalized: string | null;
  consentVersion: string | null;
};
type AllowlistEntry = {
  emailNormalized: string;
  role: string;
  featuresJson: string;
  note: string | null;
  createdBy: string;
  createdAt: number;
  expiresAt: number | null;
};

function fmtCny(microCny: number): string {
  return `¥${(microCny / 1_000_000).toFixed(4)}`;
}

function fmtDate(ms: number | null | undefined): string {
  if (!ms) return '—';
  return new Date(ms).toISOString().replace('T', ' ').slice(0, 19) + 'Z';
}

function fmtDuration(ms: number): string {
  const sec = Math.max(0, Math.round(ms / 1000));
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min}m`;
  return `${Math.floor(min / 60)}h ${min % 60}m`;
}

export default function AdminOverviewPage() {
  const [day, setDay] = useState(() => new Date().toISOString().slice(0, 10));
  const [loading, setLoading] = useState(true);
  const [denied, setDenied] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [metrics, setMetrics] = useState<TenantMetric[]>([]);
  const [alerts, setAlerts] = useState<QueueAlert[]>([]);
  const [costs, setCosts] = useState<CostUser[]>([]);
  const [queueRows, setQueueRows] = useState<QueueRow[]>([]);
  const [users, setUsers] = useState<TenantUser[]>([]);
  const [allowlist, setAllowlist] = useState<AllowlistEntry[]>([]);

  const loadAll = useCallback(async (targetDay: string) => {
    setLoading(true);
    setDenied('');
    setError('');
    try {
      const mRes = await requestJSON<{ day?: string; metrics?: TenantMetric[]; error?: string }>(
        `/api/admin/metrics?day=${encodeURIComponent(targetDay)}`,
        { cache: 'no-store' },
      );
      if (mRes.response.status === 401 || mRes.response.status === 403 || mRes.response.type === 'opaqueredirect') {
        setDenied('仅管理员可查看系统运维总览（已拒绝未授权访问）。');
        return;
      }
      if (!mRes.response.ok) {
        setError(`运维指标暂时不可用（HTTP ${mRes.response.status}）。`);
        return;
      }

      const [aRes, cRes, qRes, uRes, alRes] = await Promise.all([
        requestJSON<{ alerts?: QueueAlert[] }>('/api/admin/metrics?alerts=1', { cache: 'no-store' }),
        requestJSON<{ users?: CostUser[] }>(`/api/admin/cost?day=${encodeURIComponent(targetDay)}`, { cache: 'no-store' }),
        requestJSON<{ queue?: QueueRow[] }>('/api/admin/queue', { cache: 'no-store' }),
        requestJSON<{ users?: TenantUser[] }>('/api/admin/users', { cache: 'no-store' }),
        requestJSON<{ entries?: AllowlistEntry[] }>('/api/admin/allowlist', { cache: 'no-store' }),
      ]);

      setMetrics(Array.isArray(mRes.data?.metrics) ? mRes.data.metrics : []);
      setAlerts(Array.isArray(aRes.data?.alerts) ? aRes.data.alerts : []);
      setCosts(Array.isArray(cRes.data?.users) ? cRes.data.users : []);
      setQueueRows(Array.isArray(qRes.data?.queue) ? qRes.data.queue : []);
      setUsers(Array.isArray(uRes.data?.users) ? uRes.data.users : []);
      setAllowlist(Array.isArray(alRes.data?.entries) ? alRes.data.entries : []);
    } catch {
      setError('加载管理员统计失败，请检查网络连接。');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll(day);
  }, [day, loadAll]);

  const totals = metrics.reduce(
    (acc, m) => ({
      queued: acc.queued + m.queued,
      completed: acc.completed + m.completed,
      failed: acc.failed + m.failed,
      blocked: acc.blocked + m.blocked,
      needsAttention: acc.needsAttention + m.needsAttention,
      costMicroCny: acc.costMicroCny + m.costMicroCny,
    }),
    { queued: 0, completed: 0, failed: 0, blocked: 0, needsAttention: 0, costMicroCny: 0 },
  );
  const totalCostFromLedger = costs.reduce((sum, c) => sum + c.spentMicroCny, 0);

  return (
    <main className="wp" aria-label="管理员只读运维总览">
      <div className="wp-topbar">
        <div className="crumb">
          <a href="/">← IELTS 备考</a> / <a href="/workplace">职场英语</a> / <span>运维总览（只读）</span>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <label style={{ fontSize: 12.5, color: 'var(--ink2)' }}>
            UTC 日期：
            <input
              type="date"
              value={day}
              aria-label="统计 UTC 日期"
              onChange={e => setDay(e.target.value)}
              style={{ marginLeft: 6, padding: '4px 8px', borderRadius: 6, border: '1px solid var(--line)' }}
            />
          </label>
          <button type="button" className="btn ghost sm" disabled={loading} onClick={() => void loadAll(day)}>
            {loading ? '刷新中…' : '刷新数据'}
          </button>
        </div>
      </div>

      <h1>运维与预算总览（只读 · 内容盲视）</h1>
      <p className="sub">仅展示队列计数、延迟告警、云端开销与授权状态；绝不读取或展示学习者正文与录音。</p>

      {denied && (
        <div className="ctx-warn" role="alert">
          <b>{denied}</b>
          <p className="note" style={{ margin: '6px 0 0' }}>
            普通学习者账号无权访问此视图；管理员请使用已授予 admin 角色的账号登录。
          </p>
        </div>
      )}

      {error && (
        <div className="ctx-warn" role="alert">
          <span>{error}</span>
        </div>
      )}

      {!denied && !error && (
        <>
          <div className="prog-kpis" style={{ marginBottom: 16 }}>
            <div className="panel prog-kpi"><span className="label">排队中 (指标快照)</span><b>{totals.queued}</b><small>含活跃队列汇总</small></div>
            <div className="panel prog-kpi"><span className="label">今日已完成</span><b>{totals.completed}</b><small>{day}</small></div>
            <div className="panel prog-kpi"><span className="label">失败 / 阻塞</span><b>{totals.failed + totals.blocked}</b><small>需关注 {totals.needsAttention}</small></div>
            <div className="panel prog-kpi"><span className="label">今日云端消耗</span><b>{fmtCny(Math.max(totals.costMicroCny, totalCostFromLedger))}</b><small>全局日上限 ¥20.00</small></div>
          </div>

          <div className="panel" style={{ marginBottom: 16 }}>
            <p className="label">⏰ 队列积压告警（&gt; 15 分钟未处理）</p>
            {alerts.length === 0 ? (
              <p className="note" style={{ margin: 0 }}>当前无超时积压任务。</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr><th>租户 ID</th><th>最早入队</th><th>积压时长</th></tr>
                </thead>
                <tbody>
                  {alerts.map(a => (
                    <tr key={a.userId}>
                      <td><code>{a.userId}</code></td>
                      <td>{fmtDate(a.oldestQueuedAt)}</td>
                      <td>{fmtDuration(a.ageMs)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="panel" style={{ marginBottom: 16 }}>
            <p className="label">📥 实时队列深度按租户与状态</p>
            {queueRows.length === 0 ? (
              <p className="note" style={{ margin: 0 }}>当前 review_tasks 无待处理或运行中记录。</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr><th>租户 ID</th><th>状态</th><th>任务数</th></tr>
                </thead>
                <tbody>
                  {queueRows.map((q, i) => (
                    <tr key={`${q.userId}-${q.state}-${i}`}>
                      <td><code>{q.userId}</code></td>
                      <td>{q.state}</td>
                      <td>{q.count}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="panel" style={{ marginBottom: 16 }}>
            <p className="label">💰 今日单用户与系统预算明细 ({day})</p>
            {costs.length === 0 ? (
              <p className="note" style={{ margin: 0 }}>该 UTC 日期暂无云端计费记录。</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr><th>租户 ID</th><th>消耗金额</th></tr>
                </thead>
                <tbody>
                  {costs.map(c => (
                    <tr key={c.userId}>
                      <td><code>{c.userId}</code></td>
                      <td>{fmtCny(c.spentMicroCny)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="panel" style={{ marginBottom: 16 }}>
            <p className="label">👥 已注册账号状态与同意版本（{users.length}）</p>
            {users.length === 0 ? (
              <p className="note" style={{ margin: 0 }}>暂无租户记录。</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr><th>租户 ID</th><th>邮箱</th><th>角色</th><th>状态</th><th>语音同意版本</th><th>更新时间</th></tr>
                </thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u.userId}>
                      <td><code>{u.userId}</code></td>
                      <td>{u.emailNormalized ?? '—'}</td>
                      <td>{u.role}</td>
                      <td>{u.status}</td>
                      <td>{u.consentVersion ?? '未授权'}</td>
                      <td>{fmtDate(u.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="panel">
            <p className="label">🪪 只读白名单列表（{allowlist.length} · 变更请通过运维 CLI / Admin API）</p>
            {allowlist.length === 0 ? (
              <p className="note" style={{ margin: 0 }}>暂无预授权白名单条目。</p>
            ) : (
              <table className="admin-table">
                <thead>
                  <tr><th>邮箱</th><th>角色</th><th>过期时间</th><th>备注</th></tr>
                </thead>
                <tbody>
                  {allowlist.map(e => (
                    <tr key={e.emailNormalized}>
                      <td>{e.emailNormalized}</td>
                      <td>{e.role}</td>
                      <td>{fmtDate(e.expiresAt)}</td>
                      <td>{e.note ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </main>
  );
}
