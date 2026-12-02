'use client';
// V3 F1/D1/Decision-9 Workplace Settings: role lens, start level, Chinese support
// preference (null -> en default unless explicitly set), and playback rate (strictly 0.85 | 1 | 1.15).
import type { Level, RoleLens } from '@/lib/workplace/scenario';
import {
  VALID_PLAYBACK_RATES,
  type PlaybackRate,
  type SubtitleModeUi,
  type WorkplaceProfileData,
} from '@/lib/workplace/profile-shared';
import { WORKPLACE_LEVEL_ZH, WORKPLACE_ROLE_CHIPS } from './workplace-types';
import { ConsentDisclosurePanel } from './PrivacyConsentDialog';

const RATE_LABELS: Record<PlaybackRate, string> = {
  0.85: '0.85× 稍慢清晰',
  1: '1× 正常语速',
  1.15: '1.15× 真实偏快',
};

const SUB_LABELS: { key: SubtitleModeUi; label: string; desc: string }[] = [
  { key: 'blind', label: '纯盲听', desc: '先听声音再点「看原文」，锻炼真实会议抓关键信息' },
  { key: 'en', label: '仅英文字幕', desc: '对照英文原话跟听，不自动展开中文翻译' },
  { key: 'both', label: '中英对照', desc: '零基础热身阶段同时显示中文辅助理解' },
];

export default function SettingsView({
  account = '',
  profile,
  subtitleMode,
  playRate,
  saving,
  notice,
  onSaveProfile,
  onSubtitleChange,
  onPlayRateChange,
  onRetakeQuiz,
}: {
  account?: string;
  profile: WorkplaceProfileData;
  subtitleMode: SubtitleModeUi;
  playRate: PlaybackRate;
  saving?: boolean;
  notice?: string;
  onSaveProfile: (patch: { roleLens?: RoleLens | null; startLevel?: Level | null; weeklyMinutes?: number | null }) => Promise<void>;
  onSubtitleChange: (next: SubtitleModeUi) => void;
  onPlayRateChange: (rate: PlaybackRate) => void;
  onRetakeQuiz: () => void;
}) {
  const roleChoices = WORKPLACE_ROLE_CHIPS.filter(c => c.key !== 'all');

  return (
    <div className="settings-wrap" role="region" aria-label="职场训练偏好设置">
      <div className="panel">
        <p className="label">听与跟读偏好（同步保存到当前账号）</p>
        <div className="quiz-step" style={{ marginBottom: 14 }}>
          <p style={{ fontWeight: 650, fontSize: 13.5, margin: '0 0 8px' }}>会议播放语速（Decision 9 精选三档）</p>
          <div className="seg-group" role="group" aria-label="设置默认语速">
            {VALID_PLAYBACK_RATES.map(r => (
              <button
                key={r}
                type="button"
                className={`seg-btn${playRate === r ? ' on' : ''}`}
                aria-pressed={playRate === r}
                disabled={saving}
                onClick={() => onPlayRateChange(r)}
              >
                {RATE_LABELS[r]}
              </button>
            ))}
          </div>
        </div>

        <div className="quiz-step">
          <p style={{ fontWeight: 650, fontSize: 13.5, margin: '0 0 8px' }}>中文辅助与字幕显示</p>
          <div className="cards">
            {SUB_LABELS.map(item => (
              <button
                key={item.key}
                type="button"
                className={`scard${subtitleMode === item.key ? ' selected-card' : ''}`}
                aria-pressed={subtitleMode === item.key}
                disabled={saving}
                onClick={() => onSubtitleChange(item.key)}
              >
                <span className="t">{item.label}</span>
                <span className="d">{item.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="panel">
        <p className="label">角色与难度起点</p>
        <div className="quiz-step" style={{ marginBottom: 14 }}>
          <p style={{ fontWeight: 650, fontSize: 13.5, margin: '0 0 8px' }}>我的日常/目标角色</p>
          <div className="roles">
            {roleChoices.map(r => (
              <button
                key={r.key}
                type="button"
                className={`rchip${profile.roleLens === r.key ? ' on' : ''}`}
                aria-pressed={profile.roleLens === r.key}
                disabled={saving}
                onClick={() => void onSaveProfile({ roleLens: r.key as RoleLens })}
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>

        <div className="quiz-step" style={{ marginBottom: 12 }}>
          <p style={{ fontWeight: 650, fontSize: 13.5, margin: '0 0 8px' }}>起点难度推荐</p>
          <div className="roles">
            {(['starter', 'foundation', 'working', 'advanced'] as const).map(lv => (
              <button
                key={lv}
                type="button"
                className={`rchip lchip${profile.startLevel === lv ? ' on' : ''}`}
                aria-pressed={profile.startLevel === lv}
                disabled={saving}
                onClick={() => void onSaveProfile({ startLevel: lv })}
              >
                {WORKPLACE_LEVEL_ZH[lv] ?? lv}
              </button>
            ))}
          </div>
        </div>

        <div className="btnrow">
          <button type="button" className="btn ghost sm" onClick={onRetakeQuiz}>重新做一次 3 分钟定位</button>
        </div>
        {notice && <p className="sl-hint" role="status" style={{ marginTop: 10 }}>{notice}</p>}
      </div>

      {account && <ConsentDisclosurePanel account={account} />}
    </div>
  );
}
