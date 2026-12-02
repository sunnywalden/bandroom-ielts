// Pure client/server-shared types and Decision-9 profile helpers (no DB/Cloudflare imports).
import type { Level, RoleLens } from "./scenario";

export const ZH_MODES = ["all", "tap", "off"] as const;
export type ZhMode = typeof ZH_MODES[number];

export const VALID_PLAYBACK_RATES = [0.85, 1, 1.15] as const;
export type PlaybackRate = typeof VALID_PLAYBACK_RATES[number];

export type SubtitleModeUi = "blind" | "en" | "both";

export type WorkplaceProfileData = {
  roleLens: RoleLens | null;
  startLevel: Level | null;
  zhMode: ZhMode | null;
  playbackRate: PlaybackRate;
  weeklyMinutes: number | null;
  targetDate: string | null;
  onboardedAt: number | null;
  updatedAt: number | null;
};

export function zhModeToSubtitleMode(zhMode: ZhMode | null | undefined): SubtitleModeUi {
  if (zhMode === "all") return "both";
  if (zhMode === "off") return "blind";
  return "en";
}

export function subtitleModeToZhMode(sub: SubtitleModeUi): ZhMode {
  if (sub === "both") return "all";
  if (sub === "blind") return "off";
  return "tap";
}
