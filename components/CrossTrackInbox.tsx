'use client';

import { useCallback, useState } from 'react';
import { Inbox } from 'lucide-react';
import { requestJSON } from '@/app/request-json';

type WorkplaceReviewStatus = {
  executor: 'local' | 'cloud' | 'hybrid' | 'none';
  online: boolean;
  providerArrears?: boolean;
  queued: number;
  retrying?: number;
  running: number;
  etaSeconds: number | null;
};

type CoachSummary = {
  reviewTasks?: Array<{ id: string; state: string; lastError?: string | null }>;
  automation?: { connected?: boolean };
};

/**
 * Lazy-aggregated cross-track review inbox (PR 3 / Review R5).
 * Never polls in the background while closed; fetches IELTS & Workplace review
 * status on demand when the user opens the popover or clicks refresh.
 */
export default function CrossTrackInbox() {
  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [wpStatus, setWpStatus] = useState<WorkplaceReviewStatus | null>(null);
  const [ieltsPending, setIeltsPending] = useState(0);
  const [ieltsAttention, setIeltsAttention] = useState(0);
  const [ieltsConnected, setIeltsConnected] = useState<boolean | null>(null);

  const loadInbox = useCallback(async () => {
    setLoading(true);
    try {
      const [wpRes, coachRes] = await Promise.all([
        requestJSON<WorkplaceReviewStatus>('/api/workplace/review-status', { cache: 'no-store' }).catch(() => null),
        requestJSON<CoachSummary>('/api/coach', { cache: 'no-store' }).catch(() => null),
      ]);
      if (wpRes?.response.ok && wpRes.data) {
        setWpStatus(wpRes.data);
      }
      if (coachRes?.response.ok && coachRes.data) {
        const tasks = coachRes.data.reviewTasks ?? [];
        setIeltsPending(tasks.filter((t) => t.state === 'queued' || t.state === 'running' || t.state === 'retry_wait').length);
        setIeltsAttention(tasks.filter((t) => t.state === 'needs_attention' || t.state === 'blocked').length);
        setIeltsConnected(coachRes.data.automation?.connected ?? null);
      }
      setLoaded(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const wpInFlight = (wpStatus?.queued ?? 0) + (wpStatus?.running ?? 0);
  const totalCount = wpInFlight + ieltsPending + ieltsAttention;

  const wpLine = !wpStatus
    ? '暂未获取到职场评审状态'
    : wpStatus.executor === 'none'
      ? '评审服务未配置'
      : wpStatus.providerArrears
        ? '模型账户欠费，录音已保留'
        : !wpStatus.online
          ? '评审服务离线，录音已保留'
          : wpInFlight > 0
            ? `在线 · 排队 ${wpStatus.queued} / 进行中 ${wpStatus.running}`
            : '在线 · 当前无排队任务';

  return (
    <details
      className="inbox"
      data-testid="cross-track-inbox"
      onToggle={(e) => {
        if (e.currentTarget.open && !loaded && !loading) {
          void loadInbox();
        }
      }}
    >
      <summary aria-label={`跨轨批改收件箱${totalCount > 0 ? `，${totalCount} 项待处理` : ''}`}>
        <Inbox size={15} />
        <span className="inbox-title">批改</span>
        {totalCount > 0 && <span className="inbox-count">{totalCount}</span>}
      </summary>
      <div className="inbox-panel">
        <div className="inbox-head">
          <strong>跨轨批改收件箱</strong>
          <button type="button" className="text-btn" disabled={loading} onClick={() => void loadInbox()}>
            {loading ? '刷新中…' : '立即刷新'}
          </button>
        </div>

        <div className="inbox-row">
          <span className="inbox-row-label">
            <span className="inbox-track-badge ielts">IELTS</span>
            {ieltsAttention > 0
              ? `${ieltsAttention} 项需处理`
              : ieltsPending > 0
                ? `${ieltsPending} 项批改进行中`
                : '当前无待处理批改'}
          </span>
          {ieltsConnected === false && <small>批改服务当前未连接，提交会保留。</small>}
          <span className="inbox-row-actions">
            <a className="sp-link" href="/ielts/archive">查看学习档案</a>
          </span>
        </div>

        <div className="inbox-row">
          <span className="inbox-row-label">
            <span className="inbox-track-badge biz">IT 商务</span>
            {wpLine}
          </span>
          <span className="inbox-row-actions">
            <a className="sp-link" href="/workplace/progress">查看职场复盘</a>
          </span>
        </div>
      </div>
    </details>
  );
}
