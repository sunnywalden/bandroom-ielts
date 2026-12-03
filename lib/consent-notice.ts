// Shared client/server consent v2 disclosure metadata (no DB imports).
export const CONSENT_VERSION_V1 = "voice-processing-v1";
export const CONSENT_VERSION_V2 = "voice-processing-v2";

export const CONSENT_DISCLOSURE_V2 = {
  version: CONSENT_VERSION_V2,
  title: "语音数据处理与云端评审授权说明（v2）",
  retentionDays: 90,
  subprocessors: [
    {
      name: "Cloudflare Workers / D1 / R2（全球边缘节点）",
      purpose: "账号会话鉴权、学习记录持久化、原始录音对象存储（90 天自动清理）",
    },
    {
      name: "Cloudflare Workers AI（@cf/openai/whisper-large-v3-turbo）",
      purpose: "职场口语云端转写（仅读取提交录音，不用于第三方公开模型训练）",
    },
    {
      name: "阿里云百炼 DashScope 中国区端点（dashscope.aliyuncs.com）",
      purpose: "基于转写/文本与任务成功标准生成职场表达反馈与会前排练卡",
    },
  ],
  adminBreakGlassRule:
    "管理员后台仅可见用量与状态计数（不读取原文/音频）；仅在明确运维排障开启 Break-Glass 审计授权后方可临时访问并留下不可篡改审计日志。",
  learnerRights:
    "你随时可以在「偏好设置 -> 隐私与数据管理」撤回语音授权（撤回后待处理语音任务将中止）、一键导出个人数据档案（JSON），或永久删除全部个人数据与录音。",
} as const;

// Phase 2 incremental purpose-scoped consent for synchronous Azure short-audio
// pronunciation drills. Deliberately separated from global `voice-processing-v2`
// so existing IELTS/Workplace learners are never locked out.
export const DRILL_AZURE_CONSENT_PURPOSE = "pronunciation-drill-azure";
export const DRILL_AZURE_CONSENT_VERSION = "drill-azure-v1";

export const DRILL_AZURE_CONSENT_DISCLOSURE = {
  purpose: DRILL_AZURE_CONSENT_PURPOSE,
  version: DRILL_AZURE_CONSENT_VERSION,
  title: "同步发音评测（Azure AI Speech）增量授权说明",
  locale: "en-US",
  subprocessor: {
    name: "Microsoft Azure AI Speech（Pronunciation Assessment REST API）",
    purpose: "对 ≤15 秒的美式英语短句跟读进行实时音素、音节与韵律评测（不用于第三方模型训练）",
  },
  storagePolicy:
    "默认零落盘：跟读短音频经 Worker 内存实时转发评测后立即丢弃，不在云端保存原始音频；仅保存结构化音素/韵律结果至你的个人学习记录。",
  honestyDisclosure:
    "评测结果标注为 engine_calibrated，仅代表本次 en-US 短句跟读表现，不代表官方雅思口语总分。",
} as const;
