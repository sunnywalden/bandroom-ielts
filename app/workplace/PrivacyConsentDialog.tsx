'use client';
// V3 G2: Voice Consent v2 dialog & self-service DSR (export + delete) controls.
import { useEffect, useState } from 'react';
import { requestJSON } from '@/app/request-json';
import { CONSENT_DISCLOSURE_V2, CONSENT_VERSION_V2 } from '@/lib/consent-notice';

export type ConsentSnapshot = {
  version: string | null;
  at: number | null;
  required: string;
  valid: boolean;
};

export function ConsentDisclosurePanel({
  account,
  compact = false,
  onConsented,
}: {
  account: string;
  compact?: boolean;
  onConsented?: () => void;
}) {
  const [status, setStatus] = useState<ConsentSnapshot | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [dsrBusy, setDsrBusy] = useState(false);
  const [deleteConfirmStep, setDeleteConfirmStep] = useState(false);

  useEffect(() => {
    if (!account) return;
    requestJSON<ConsentSnapshot>('/api/consent', { cache: 'no-store' })
      .then(({ response, data }) => {
        if (response.ok && data) setStatus(data);
      })
      .catch(() => { /* fallback when mocked */ });
  }, [account]);

  async function grantConsent() {
    if (!account || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const targetVersion = status?.required || CONSENT_VERSION_V2;
      const res = await requestJSON<{ recorded?: boolean; version?: string; error?: string }>('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify({ action: 'grant', version: targetVersion }),
      });
      if (res.response.ok && res.data.recorded) {
        setStatus(s => s ? { ...s, version: res.data.version ?? targetVersion, at: Date.now(), valid: true } : { version: targetVersion, at: Date.now(), required: targetVersion, valid: true });
        setNotice(`已确认并保存语音数据处理授权（${res.data.version ?? targetVersion}）。`);
        onConsented?.();
      } else {
        setNotice('保存授权失败，请刷新页面后重试。');
      }
    } catch {
      setNotice('网络异常，未能完成授权确认。');
    } finally {
      setBusy(false);
    }
  }

  async function withdraw() {
    if (!account || busy) return;
    setBusy(true);
    setNotice('');
    try {
      const res = await requestJSON<{ withdrawn?: boolean }>('/api/consent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Bandroom-Account': account },
        body: JSON.stringify({ action: 'withdraw' }),
      });
      if (res.response.ok && res.data.withdrawn) {
        setStatus(s => s ? { ...s, version: null, at: null, valid: false } : null);
        setNotice('已撤回语音授权：待处理的云端语音任务已中止，录音保留直至过期或被你手动删除。');
      } else {
        setNotice('撤回失败，请刷新后重试。');
      }
    } catch {
      setNotice('网络异常，未能撤回授权。');
    } finally {
      setBusy(false);
    }
  }

  async function exportMyData() {
    if (dsrBusy) return;
    setDsrBusy(true);
    setNotice('');
    try {
      const res = await fetch('/api/dsr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'export' }),
      });
      if (!res.ok) {
        setNotice('数据导出暂时不可用，请稍后重试。');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `bandroom-data-export-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setNotice('个人数据档案（JSON）已导出到本机。');
    } catch {
      setNotice('网络异常，导出失败。');
    } finally {
      setDsrBusy(false);
    }
  }

  async function deleteMyData() {
    if (dsrBusy) return;
    setDsrBusy(true);
    setNotice('');
    try {
      const res = await requestJSON<{ jobId?: string; status?: string; error?: string }>('/api/dsr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'delete' }),
      });
      if (res.response.ok) {
        setDeleteConfirmStep(false);
        setNotice(`已完成个人数据与录音彻底清除（作业号：${res.data.jobId ?? 'completed'}）。当前页面即将失去历史记录。`);
      } else {
        setNotice('删除操作未能完成，请刷新确认登录状态后重试。');
      }
    } catch {
      setNotice('网络异常，删除请求未能提交。');
    } finally {
      setDsrBusy(false);
    }
  }

  return (
    <div className="panel" role="region" aria-label="隐私授权与个人数据控制">
      <p className="label">🔐 {CONSENT_DISCLOSURE_V2.title}</p>
      <p className="resume-meta" style={{ marginBottom: 8 }}>
        当前状态：{status ? (status.valid ? `已有效授权 (${status.version})` : '尚未确认最新版语音授权') : '同步检查中…'}
        {' · '}要求版本：{status?.required ?? CONSENT_VERSION_V2}
      </p>

      <div className="template" style={{ fontSize: 12.5 }}>
        <p style={{ margin: '0 0 6px' }}><b>第三方处理与保留说明（最长保留 {CONSENT_DISCLOSURE_V2.retentionDays} 天）：</b></p>
        <ul className="criteria" style={{ marginBottom: 8 }}>
          {CONSENT_DISCLOSURE_V2.subprocessors.map(sp => (
            <li key={sp.name}><span className="box">·</span><span><b>{sp.name}</b>：{sp.purpose}</span></li>
          ))}
        </ul>
        <p style={{ margin: '0 0 4px' }}><b>管理员边界：</b>{CONSENT_DISCLOSURE_V2.adminBreakGlassRule}</p>
        <p style={{ margin: 0 }}><b>你的权利：</b>{CONSENT_DISCLOSURE_V2.learnerRights}</p>
      </div>

      <div className="btnrow">
        <button type="button" className="btn sm" disabled={busy} onClick={() => void grantConsent()}>
          {busy ? '处理中…' : `同意并启用语音处理 (${status?.required ?? CONSENT_VERSION_V2})`}
        </button>
        {!compact && status?.valid && (
          <button type="button" className="btn ghost sm" disabled={busy} onClick={() => void withdraw()}>
            撤回语音授权
          </button>
        )}
      </div>

      {!compact && (
        <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--line)' }}>
          <p className="label">我的数据导出与彻底删除（DSR）</p>
          <div className="btnrow">
            <button type="button" className="btn ghost sm" disabled={dsrBusy} onClick={() => void exportMyData()}>
              {dsrBusy ? '正在导出…' : '⬇ 一键导出全部个人数据 (JSON)'}
            </button>
            {!deleteConfirmStep ? (
              <button type="button" className="icon-btn danger" disabled={dsrBusy} onClick={() => setDeleteConfirmStep(true)}>
                永久删除个人数据与录音…
              </button>
            ) : (
              <>
                <button type="button" className="icon-btn danger" disabled={dsrBusy} onClick={() => void deleteMyData()}>
                  ⚠ 确认永久清除全部数据（不可恢复）
                </button>
                <button type="button" className="btn ghost sm" onClick={() => setDeleteConfirmStep(false)}>
                  取消
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {notice && <p className="sl-hint" role="status" style={{ marginTop: 10 }}>{notice}</p>}
    </div>
  );
}
