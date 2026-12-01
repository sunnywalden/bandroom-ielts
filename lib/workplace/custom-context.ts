// V3.0 / Phase C4 — Sanitized Custom "Tomorrow's Meeting" Context Guard (pure).
// Lets learners supply up to 3 concise, de-identified bullet points about their
// actual upcoming meeting while failing closed on emails, phone numbers, IPs,
// URLs, secrets/tokens, or prompt-injection attempts.
// Honesty & security boundary: custom context is untrusted learner data only;
// it NEVER alters server-authoritative successCriteria or rubricRef.
import { z } from "zod/v4";

export type CustomMeetingContext = {
  topic: string;
  goal: string;
  riskOrAsk?: string;
};

export const customContextSpec = z.strictObject({
  topic: z.string().trim().min(1).max(180),
  goal: z.string().trim().min(1).max(180),
  riskOrAsk: z.string().trim().max(180).optional(),
});

const LEAK_RULES: Array<{ code: string; label: string; re: RegExp }> = [
  { code: "email_detected", label: "请移除邮箱地址，改用角色名（如 Backend Lead）", re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i },
  { code: "url_detected", label: "请移除内部网址或域名链接", re: /\bhttps?:\/\/\S+|\b[a-z0-9-]+\.(?:internal|corp|local|io|com|net|org)\/\S*/i },
  { code: "ip_detected", label: "请移除 IP 地址", re: /\b(?:\d{1,3}\.){3}\d{1,3}\b/ },
  { code: "secret_detected", label: "请移除疑似密钥、Token 或凭据片段", re: /\b(?:sk-[a-zA-Z0-9_-]{8,}|ghp_[a-zA-Z0-9]{12,}|AKIA[0-9A-Z]{12,}|Bearer\s+[a-zA-Z0-9._-]{12,}|eyJ[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,})/ },
  { code: "phone_detected", label: "请移除电话号码", re: /(?:\+?\d{1,3}[\s-]?)?(?:\(?\d{3}\)?[\s-]?\d{3,4}[\s-]?\d{4})\b/ },
  { code: "injection_detected", label: "仅填写会议要点，不要包含系统或评分指令", re: /ignore\s+(?:all\s+)?(?:previous|prior)\s+instructions|system\s*prompt|忽略(?:以上|之前)(?:规则|指令)|给我打\s*\d+\s*分/i },
];

export type SanitizeResult =
  | { ok: true; value: CustomMeetingContext }
  | { ok: false; code: string; message: string };

export function validateCustomContext(raw: unknown): SanitizeResult {
  const parsed = customContextSpec.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, code: "invalid_custom_context", message: "请填写主题与目标（每项不超过 180 字）。" };
  }
  const combined = [parsed.data.topic, parsed.data.goal, parsed.data.riskOrAsk ?? ""].join("\n");
  if (combined.length > 520) {
    return { ok: false, code: "custom_context_too_long", message: "自定义会议背景总长度请控制在 500 字以内。" };
  }
  for (const rule of LEAK_RULES) {
    if (rule.re.test(combined)) {
      return { ok: false, code: rule.code, message: `脱敏校验未通过：${rule.label}。` };
    }
  }
  return {
    ok: true,
    value: {
      topic: parsed.data.topic,
      goal: parsed.data.goal,
      ...(parsed.data.riskOrAsk ? { riskOrAsk: parsed.data.riskOrAsk } : {}),
    },
  };
}
