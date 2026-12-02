'use client';
// V2 Phase B3 — Artifact-Native Workplace Writing Studio.
// Reuses Bandroom's deterministic diffWords engine (app/writing-diff.ts) to
// provide a real two-draft revision loop with genre-authentic workplace chrome
// (PR comment prefix chips, Jira bug ticket checklist, Slack/Memo structure),
// live word count, copy-to-clipboard, and inline v1->v2 diff preview.
import { useMemo, useState } from 'react';
import { diffWords } from '../writing-diff';
import type { WritingGenre } from '@/lib/workplace/scenario';

const GENRE_META: Record<WritingGenre, { badge: string; title: string; placeholderHint: string; chips?: string[] }> = {
  'review-comment': {
    badge: 'GitHub PR Review',
    title: '代码评审评论工作台',
    placeholderHint: '用 nit / suggestion / blocking 区分语气与阻塞级别',
    chips: ['nit: ', 'suggestion: ', 'blocking: ', 'question: '],
  },
  ticket: {
    badge: 'Jira Bug Ticket',
    title: '缺陷报告工单工作台',
    placeholderHint: '按复现步骤 → 期望 vs 实际 → Severity 证据 → 影响范围分段',
    chips: ['Steps to reproduce: ', 'Expected: ', 'Actual: ', 'Blast radius: '],
  },
  'status-update': {
    badge: 'Slack / Email Status',
    title: '异步状态同步工作台',
    placeholderHint: '先给整体 RAG 状态，再交代偏差/缓解/明确 Ask 与截止时间',
    chips: ['Overall: Green — ', 'Risk / Slip: ', 'Mitigation: ', 'Ask (by EOD): '],
  },
  'prd-summary': {
    badge: 'PRD / RFC One-Pager',
    title: '需求与方案决策摘要',
    placeholderHint: '用户问题带证据 → 达成范围/方案 → 明确延后或替代理由 → 截止日',
    chips: ['Problem: ', 'Proposal: ', 'Alternative rejected: ', 'Review by: '],
  },
  'incident-note': {
    badge: 'Incident Update',
    title: '故障通告工作台',
    placeholderHint: '当前影响 → 已采取止血动作 → 下次同步时间',
    chips: ['Impact: ', 'Mitigation in progress: ', 'Next update: '],
  },
  postmortem: {
    badge: 'Blameless Postmortem',
    title: '无指责事故复盘工作台',
    placeholderHint: '时间线事实 → 根因（系统而非个人）→ 带 owner 与日期的防护行动',
    chips: ['Timeline: ', 'Root cause: ', 'Action item (owner/due): '],
  },
  'release-signoff': {
    badge: 'Release Go/No-Go Sign-off',
    title: '发布 Go/No-Go 签核工作台',
    placeholderHint: '明确放行结论（Go / Conditional Go / No-Go）→ 验证范围 → 已知风险与缓解 → 回滚触发器',
    chips: ['Decision: Conditional Go — ', 'Tested scope: ', 'Known risks & mitigation: ', 'Rollback trigger: '],
  },
  'resume-bullet': {
    badge: 'Resume Achievement Bullet',
    title: '英文简历成果条目工作台',
    placeholderHint: '强动词开头 → 具体系统动作/范围 → 可验证工程结果（无虚构指标）',
    chips: ['Led ', 'Redesigned ', 'Reduced ', 'Automated '],
  },
  'cover-note': {
    badge: 'Role Application Cover Note',
    title: '职位申请简短自荐信工作台',
    placeholderHint: '匹配该岗位的 1 段核心经验 → 可验证项目证据 → 礼貌收尾与期望沟通',
    chips: ['Reaching out regarding ', 'In my recent role, I ', 'Would welcome a chat about '],
  },
  'linkedin-summary': {
    badge: 'Profile About Summary',
    title: '英文职业简介（Summary）工作台',
    placeholderHint: '专注方向与定位 → 2 个可验证代表项目范围 → 寻求合作的团队环境',
    chips: ['Backend & platform engineer focused on ', 'Recent work includes ', 'Looking to contribute to '],
  },
  'follow-up-email': {
    badge: 'Post-Interview Follow-up',
    title: '面试后感谢与补充跟进邮件',
    placeholderHint: '感谢沟通 → 点出 1 个具体讨论话题 → 礼貌重申兴趣与后续配合',
    chips: ['Thank you for speaking with me today about ', 'I especially enjoyed discussing ', 'Please let me know if '],
  },
};

function countWords(text: string): number {
  return (text.trim().match(/\S+/g) ?? []).length;
}

export default function WorkplaceWritingStudio({
  genre,
  brief,
  wordRange,
  structureHints,
  value,
  onChange,
  firstDraft,
  previousFeedback,
}: {
  genre: WritingGenre;
  brief: string;
  wordRange: [number, number];
  structureHints: string[];
  value: string;
  onChange: (next: string) => void;
  firstDraft?: string;
  previousFeedback?: string;
}) {
  const meta = GENRE_META[genre] ?? { badge: genre, title: `异步写作 · ${genre}`, placeholderHint: brief };
  const [checkedHints, setCheckedHints] = useState<number[]>([]);
  const [copied, setCopied] = useState(false);
  const words = countWords(value);
  const inRange = words >= wordRange[0] && words <= wordRange[1];
  const isRevising = Boolean(firstDraft && firstDraft.trim().length > 0);

  const diffOps = useMemo(
    () => (isRevising && firstDraft ? diffWords(firstDraft, value) : []),
    [isRevising, firstDraft, value],
  );
  const changed = useMemo(
    () => diffOps.some(op => op.type !== 'equal'),
    [diffOps],
  );

  const toggleHint = (i: number) => {
    setCheckedHints(prev => (prev.includes(i) ? prev.filter(x => x !== i) : [...prev, i]));
  };

  const insertPrefix = (prefix: string) => {
    const needsNewline = value.length > 0 && !value.endsWith('\n') && !value.endsWith(' ');
    onChange(value + (needsNewline ? '\n' : '') + prefix);
  };

  const copyDraft = async () => {
    if (!value.trim()) return;
    try {
      await navigator.clipboard?.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch { /* clipboard unavailable in headless/jsdom */ }
  };

  return (
    <div className="ws-wrap">
      <div className="ws-chrome">
        <div className="ws-chrome-left">
          <span className="ws-badge">{meta.badge}</span>
          <b>{isRevising ? `${meta.title} · 二稿修订` : meta.title}</b>
        </div>
        <div className="ws-chrome-right">
          <span className={`wc${inRange ? ' ok' : ''}`}>
            当前 {words} 词 · 目标 {wordRange[0]}–{wordRange[1]} 词
          </span>
          <button type="button" className="sl-btn" disabled={!value.trim()} onClick={() => void copyDraft()}>
            {copied ? '已复制 ✓' : '📋 复制英文成品'}
          </button>
        </div>
      </div>

      <div className="ws-brief"><b>任务要求：</b>{brief}</div>

      <div className="ws-hints" role="group" aria-label="结构检查清单">
        <span className="ws-hints-label">结构脚手架（边写边勾选）：</span>
        {structureHints.map((h, i) => (
          <label key={i} className={`ws-hint-chip${checkedHints.includes(i) ? ' checked' : ''}`}>
            <input type="checkbox" checked={checkedHints.includes(i)} onChange={() => toggleHint(i)} />
            <span>{h}</span>
          </label>
        ))}
      </div>

      {meta.chips && (
        <div className="ws-prefix-row" aria-label="快捷标签插入">
          <span className="ws-hints-label">快捷插入：</span>
          {meta.chips.map(chip => (
            <button key={chip} type="button" className="ws-chip-btn" onClick={() => insertPrefix(chip)}>
              + {chip.trim()}
            </button>
          ))}
        </div>
      )}

      {isRevising && firstDraft && (
        <div className="ws-rev-panel" aria-label="首稿与二稿改动对照">
          <div className="ws-rev-head">
            <span className="label">二稿修订对照（复用词级 Diff）</span>
            <span className={`ws-rev-state${changed ? ' changed' : ''}`}>
              {changed ? '✓ 已相对首稿做出修改' : '尚未修改首稿内容'}
            </span>
          </div>
          {previousFeedback && (
            <details className="ws-fb-ref">
              <summary>展开首稿教练反馈要点</summary>
              <div className="ws-fb-ref-body">{previousFeedback}</div>
            </details>
          )}
          <div className="ws-diff" lang="en" aria-label="首稿与二稿差异">
            {diffOps.map((op, i) =>
              op.type === 'del' ? <del key={i} className="ws-del">{op.text}</del>
                : op.type === 'ins' ? <ins key={i} className="ws-ins">{op.text}</ins>
                  : <span key={i}>{op.text}</span>,
            ).reduce<React.ReactNode[]>((acc, el, i) => (i === 0 ? [el] : [...acc, ' ', el]), [])}
          </div>
        </div>
      )}

      <textarea
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={`${brief}\n（${meta.placeholderHint}）`}
        aria-label="职场英文写作编辑区"
      />
    </div>
  );
}
