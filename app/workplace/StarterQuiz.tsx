'use client';
// V3 D1/F1: 3-question zero-jargon starter placement quiz.
// Never uses B1/CEFR/IELTS labels; persists strictly to `workplace_profile`.
import { useState } from 'react';
import type { Level, RoleLens } from '@/lib/workplace/scenario';
import { WORKPLACE_ROLE_CHIPS } from './workplace-types';

const COMFORT_OPTIONS: { level: Level; title: string; detail: string }[] = [
  {
    level: 'starter',
    title: '刚起步 · 想从 3 句简单短英热身',
    detail: '遇到即时开麦会紧张，先用最简短日常站会/群聊句式建立张口手感',
  },
  {
    level: 'foundation',
    title: '读写可以 · 日常站会开口还不够顺',
    detail: '能在异步消息里表达清楚，需要强化 30 秒口头同步与简短提问',
  },
  {
    level: 'working',
    title: '日常会沟通 · 想练代码评审与方案澄清',
    detail: '想打磨礼貌反对、边界追问、故障排查与跨团队协商语气',
  },
  {
    level: 'advanced',
    title: '高压实战 · 推进上线门禁、复盘或英文面试',
    detail: '侧重多方利益冲突、无指责事故复盘、架构权衡或海外岗位沟通',
  },
];

const MINUTES_OPTIONS = [
  { mins: 30, label: '每周 30 分钟（约 2 个核心微练）' },
  { mins: 60, label: '每周 60 分钟（约 3 组场景 + 复盘）' },
  { mins: 120, label: '每周 120 分钟（高密度冲刺练习）' },
];

export default function StarterQuiz({
  initialRole,
  initialLevel,
  initialMinutes,
  busy,
  onSave,
  onDismiss,
}: {
  initialRole: string;
  initialLevel: Level | null;
  initialMinutes: number | null;
  busy?: boolean;
  onSave: (vals: { roleLens: RoleLens; startLevel: Level; weeklyMinutes: number }) => Promise<void> | void;
  onDismiss?: () => void;
}) {
  const roleChoices = WORKPLACE_ROLE_CHIPS.filter(c => c.key !== 'all');
  const [roleLens, setRoleLens] = useState<string>(
    initialRole && initialRole !== 'all' ? initialRole : 'backend',
  );
  const [startLevel, setStartLevel] = useState<Level>(initialLevel ?? 'starter');
  const [weeklyMinutes, setWeeklyMinutes] = useState<number>(initialMinutes ?? 60);

  return (
    <section className="panel quiz-card" aria-label="3 分钟起步定位测验">
      <div className="sc-head">
        <div>
          <p className="label">✨ 3 分钟定制起步路线 · 不考语法题、不贴水平分数</p>
          <h2 style={{ fontSize: 17, margin: '2px 0 4px' }}>选出最贴近你当前工作的起点</h2>
          <p className="resume-meta">保存后将记住你的角色与起点难度，并可随时在「设置」调整。</p>
        </div>
        {onDismiss && (
          <button type="button" className="btn ghost sm" onClick={onDismiss}>稍后再说</button>
        )}
      </div>

      <div className="quiz-step">
        <p className="label">1. 你目前或目标扮演的协作角色？</p>
        <div className="roles">
          {roleChoices.map(r => (
            <button
              key={r.key}
              type="button"
              className={`rchip${roleLens === r.key ? ' on' : ''}`}
              aria-pressed={roleLens === r.key}
              onClick={() => setRoleLens(r.key)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      <div className="quiz-step">
        <p className="label">2. 你现在用英文工作沟通的舒适度更接近哪一档？</p>
        <div className="quiz-grid">
          {COMFORT_OPTIONS.map(opt => (
            <button
              key={opt.level}
              type="button"
              className={`scard${startLevel === opt.level ? ' selected-card' : ''}`}
              aria-pressed={startLevel === opt.level}
              onClick={() => setStartLevel(opt.level)}
            >
              <span className="t">{opt.title}</span>
              <span className="d">{opt.detail}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="quiz-step">
        <p className="label">3. 本周计划投入多少职场开口练习时间？</p>
        <div className="roles">
          {MINUTES_OPTIONS.map(m => (
            <button
              key={m.mins}
              type="button"
              className={`rchip lchip${weeklyMinutes === m.mins ? ' on' : ''}`}
              aria-pressed={weeklyMinutes === m.mins}
              onClick={() => setWeeklyMinutes(m.mins)}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="btnrow">
        <button
          type="button"
          className="btn"
          disabled={busy}
          onClick={() => void onSave({
            roleLens: roleLens as RoleLens,
            startLevel,
            weeklyMinutes,
          })}
        >
          {busy ? '正在生成专属推荐…' : '保存起点并推荐今日场景 →'}
        </button>
      </div>
    </section>
  );
}
