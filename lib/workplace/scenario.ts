// V2 workplace track — scenario content contract (deep module).
//
// The workplace track is the second functional track alongside IELTS prep. It
// targets technical engineers' day-to-day communication (standup, code review,
// debugging help, async messages). This module owns the scenario shape, its
// validation, and content-addressing. It is pure (no IO) so it can be tested in
// isolation; the catalog repository (catalog.ts) owns D1 access.
//
// Honesty: successCriteria are task-success behaviors, NEVER IELTS bands. The
// runner's workplace rubric scores clarity/register/precision/actionability/
// structure, not band descriptors.
import { z } from "zod/v4";
import { hash } from "@/lib/backup-format";

export const SURFACES = [
  // Daily high-frequency (first delivery priority).
  "standup", "code-review", "debug-help", "async-message",
  // Frequent.
  "requirement-clarify", "triage",
  // Per-project lifecycle events every role attends (owner decision 2026-11-30).
  "kickoff",
  // Recurring dev-cycle reviews & meetings (owner direction 2026-11-30):
  // case review per feature, weekly team sync, sprint/project retro.
  "test-case-review", "weekly-sync", "retro",
  // Secondary / low-frequency (deferred; interview is NOT day-to-day).
  "demo", "interview", "postmortem", "design-critique",
  // Phase C2 high-leverage role-depth surfaces (owner approved 2026-12-01).
  "escalation", "stakeholder-pushback", "release-gate",
  "customer-discovery", "facilitation", "dependency-sync", "metric-storytelling",
  // V3 P1 surfaces (D2 manager, D3 job-search, E1 on-call handoff). Additive only.
  "one-on-one", "performance-conversation", "stakeholder-update",
  "self-intro", "interview-recruiter-screen", "interview-behavioral",
  "interview-technical-explain", "offer-negotiation", "handoff",
] as const;
export type Surface = typeof SURFACES[number];

// Additive only: published rows reference these values; never remove a lens.
// M2 owner decision (2026-11-30): switchable roles are frontend / backend /
// fullstack / qa / devops / project-manager / product-manager.
export const ROLE_LENSES = [
  "fullstack", "architect", "qa", "pm", "designer",
  "frontend", "backend", "devops", "project-manager", "product-manager",
  // V3 P1 lenses (D2 engineering-manager, D3 job-seeker).
  "engineering-manager", "job-seeker",
] as const;
export type RoleLens = typeof ROLE_LENSES[number];

export const WRITING_GENRES = [
  "status-update", "ticket", "prd-summary", "review-comment", "incident-note", "postmortem", "release-signoff",
  // V3 P1 D3 job-search writing genres.
  "resume-bullet", "cover-note", "linkedin-summary", "follow-up-email",
] as const;
export type WritingGenre = typeof WRITING_GENRES[number];

export type RegisterLadder = { direct: string; softened: string; diplomatic: string };

// Difficulty gradient (design review P1-B, 2026-11-30): a perceivable
// starter → foundation → working → advanced progression. Optional in the
// contract so published rows stay valid (additive only).
export const LEVELS = ["starter", "foundation", "working", "advanced"] as const;
export type Level = typeof LEVELS[number];

// Conversation simulation (owner request 2026-11-30): scripted multi-role
// meeting rehearsal. Counterpart turns are authored simulation lines — never
// real colleague observations; the UI labels them 模拟角色 and the runner
// rubric treats them as script context, not evidence about real people.
export type ConversationTurn =
  | { kind: "counterpart"; role: string; en: string; zh: string; intent: string }
  | { kind: "learner"; brief: string; timeLimitSec: number; focus: string[] };

// Realistic meeting simulation (owner correction 2026-11-30): a full meeting
// flow — facilitator opens, roles give updates in turn, questions and answers
// arise naturally, and the learner participates as one role. Scripted `say`
// turns are simulation content (TTS-voiced, labelled 模拟); `act` turns are the
// learner's moments (give an update / answer a question / ask a question).
export type MeetingMove = "open" | "update" | "question" | "answer" | "transition" | "close";
export type MeetingTurn =
  | { kind: "say"; role: string; move: MeetingMove; en: string; zh: string; to?: string }
  | { kind: "act"; expect: "update" | "answer" | "ask"; brief: string; timeLimitSec: number; focus: string[]; to?: string };

export type WorkplaceTask =
  | { kind: "spoken-turn"; brief: string; timeLimitSec: number }
  | { kind: "written-artifact"; genre: WritingGenre; brief: string; wordRange: [number, number]; structureHints: string[] }
  | { kind: "clarify-mcq"; prompt: string; choices: [string, string, string]; answer: number; why: string }
  | { kind: "conversation"; title: string; roles: { key: string; label: string }[]; turns: ConversationTurn[] }
  | { kind: "meeting"; title: string; setting: string; roles: { key: string; label: string; voice?: string }[]; turns: MeetingTurn[] };

export type WorkplaceScenario = {
  id: string;
  version: string;
  sha256: string;
  surface: Surface;
  roleLens: RoleLens;
  level?: Level;
  tags?: string[];
  estMinutes?: number;
  situation: { zh: string; en: string };
  phraseBank: [string, string][];
  collocations: [string, string][];
  registerLadders: RegisterLadder[];
  tasks: WorkplaceTask[];
  successCriteria: string[];
  rubricRef: string;
  provenance: "original" | "synthetic";
};

const phrase = z.tuple([z.string().trim().min(1).max(200), z.string().trim().min(1).max(300)]);
const ladder = z.strictObject({
  direct: z.string().trim().min(1).max(400),
  softened: z.string().trim().min(1).max(400),
  diplomatic: z.string().trim().min(1).max(400),
});
const spokenTask = z.strictObject({
  kind: z.literal("spoken-turn"),
  brief: z.string().trim().min(1).max(1400),
  timeLimitSec: z.number().int().min(5).max(300),
});
const writtenTask = z.strictObject({
  kind: z.literal("written-artifact"),
  genre: z.enum(WRITING_GENRES),
  brief: z.string().trim().min(1).max(1400),
  wordRange: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
  structureHints: z.array(z.string().trim().min(1).max(200)).min(1).max(8),
});
const mcqTask = z.strictObject({
  kind: z.literal("clarify-mcq"),
  prompt: z.string().trim().min(1).max(1400),
  choices: z.array(z.string().trim().min(1).max(400)).length(3),
  answer: z.number().int().min(0).max(2),
  why: z.string().trim().min(1).max(900),
});
const counterpartTurn = z.strictObject({
  kind: z.literal("counterpart"),
  role: z.string().trim().min(1).max(40),
  en: z.string().trim().min(1).max(400),
  zh: z.string().trim().min(1).max(400),
  intent: z.string().trim().min(1).max(200),
});
const learnerTurn = z.strictObject({
  kind: z.literal("learner"),
  brief: z.string().trim().min(1).max(1400),
  timeLimitSec: z.number().int().min(5).max(300),
  focus: z.array(z.string().trim().min(1).max(200)).min(1).max(4),
});
const conversationTurn = z.discriminatedUnion("kind", [counterpartTurn, learnerTurn]);
const conversationTask = z.strictObject({
  kind: z.literal("conversation"),
  title: z.string().trim().min(1).max(120),
  roles: z.array(z.strictObject({
    key: z.string().trim().min(1).max(40),
    label: z.string().trim().min(1).max(60),
  })).min(2).max(5),
  turns: z.array(conversationTurn).min(3).max(12),
}).refine(t => t.turns[0]?.kind === "counterpart", { message: "conversation must open with a counterpart turn" })
  .refine(t => { const n = t.turns.filter(x => x.kind === "learner").length; return n >= 1 && n <= 4; }, { message: "conversation needs 1–4 learner turns" })
  .refine(t => new Set(t.turns.filter(x => x.kind === "counterpart").map(x => x.role)).size >= 2, { message: "multi-role simulation needs ≥2 distinct counterpart roles" })
  .refine(t => { const cast = new Set(t.roles.map(r => r.key)); return t.turns.every(x => x.kind !== "counterpart" || cast.has(x.role)); }, { message: "counterpart role not in cast" });
const meetingSay = z.strictObject({
  kind: z.literal("say"),
  role: z.string().trim().min(1).max(40),
  move: z.enum(["open", "update", "question", "answer", "transition", "close"]),
  en: z.string().trim().min(1).max(600),
  zh: z.string().trim().min(1).max(600),
  to: z.string().trim().min(1).max(40).optional(),
});
const meetingAct = z.strictObject({
  kind: z.literal("act"),
  expect: z.enum(["update", "answer", "ask"]),
  brief: z.string().trim().min(1).max(1400),
  timeLimitSec: z.number().int().min(5).max(300),
  focus: z.array(z.string().trim().min(1).max(200)).min(1).max(4),
  to: z.string().trim().min(1).max(40).optional(),
});
const meetingTurn = z.discriminatedUnion("kind", [meetingSay, meetingAct]);
const meetingTask = z.strictObject({
  kind: z.literal("meeting"),
  title: z.string().trim().min(1).max(120),
  setting: z.string().trim().min(1).max(300),
  roles: z.array(z.strictObject({
    key: z.string().trim().min(1).max(40),
    label: z.string().trim().min(1).max(60),
    voice: z.string().trim().min(1).max(40).optional(),
  })).min(2).max(6),
  turns: z.array(meetingTurn).min(4).max(16),
}).refine(t => t.turns[0]?.kind === "say" && t.turns[0].move === "open", { message: "meeting must open with a say/open turn" })
  .refine(t => { const last = t.turns[t.turns.length - 1]; return last?.kind === "say" && last.move === "close"; }, { message: "meeting must end with a say/close turn" })
  .refine(t => { const n = t.turns.filter(x => x.kind === "act").length; return n >= 1 && n <= 4; }, { message: "meeting needs 1–4 learner acts" })
  .refine(t => new Set(t.turns.filter(x => x.kind === "say").map(x => x.role)).size >= 2, { message: "meeting needs ≥2 distinct participant roles" })
  .refine(t => { const cast = new Set(t.roles.map(r => r.key)); return t.turns.every(x => x.kind !== "say" || cast.has(x.role)); }, { message: "say role not in cast" })
  .refine(t => t.turns.every((x, i) => {
    // A question aimed at the learner must be followed by the learner's answer act.
    if (x.kind === "say" && x.move === "question" && x.to === "learner") {
      const n = t.turns[i + 1]; return n?.kind === "act" && n.expect === "answer";
    }
    // The learner asking a question must be followed by a scripted answer.
    if (x.kind === "act" && x.expect === "ask") {
      const n = t.turns[i + 1]; return n?.kind === "say" && n.move === "answer";
    }
    return true;
  }), { message: "question/answer turns must be paired" });
const task = z.discriminatedUnion("kind", [spokenTask, writtenTask, mcqTask, conversationTask, meetingTask]);

// Input spec (sha256 is derived, never client-supplied). Provenance must be
// original/synthetic — no scraped corporate material enters the public repo.
export const scenarioSpec = z.strictObject({
  id: z.string().trim().min(1).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  version: z.string().trim().min(1).max(40),
  surface: z.enum(SURFACES),
  roleLens: z.enum(ROLE_LENSES),
  level: z.enum(LEVELS).optional(),
  tags: z.array(z.string().trim().min(1).max(32)).max(12).optional(),
  estMinutes: z.number().int().min(1).max(60).optional(),
  situation: z.strictObject({
    zh: z.string().trim().min(1).max(2000),
    en: z.string().trim().min(1).max(2000),
  }),
  phraseBank: z.array(phrase).min(1).max(12),
  collocations: z.array(phrase).max(12),
  registerLadders: z.array(ladder).max(6),
  tasks: z.array(task).min(1).max(6),
  successCriteria: z.array(z.string().trim().min(1).max(300)).min(1).max(10),
  rubricRef: z.string().trim().min(1).max(120),
  provenance: z.enum(["original", "synthetic"]),
});

export type ScenarioInput = z.infer<typeof scenarioSpec>;

/** Canonical JSON with recursively sorted object keys — stable content addressing. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value);
  if (Array.isArray(value)) return "[" + value.map(canonicalJson).join(",") + "]";
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj).sort();
  return "{" + keys.map(k => JSON.stringify(k) + ":" + canonicalJson(obj[k])).join(",") + "}";
}

/** Content-addressed SHA over the scenario content (excluding the sha256 field). */
export async function scenarioSha(input: ScenarioInput | WorkplaceScenario): Promise<string> {
  const { sha256: _omit, ...content } = input as WorkplaceScenario;
  void _omit;
  return hash(new TextEncoder().encode(canonicalJson(content)));
}

/** Validate raw input and attach the derived content SHA. Throws on invalid shape. */
export async function parseScenario(raw: unknown): Promise<WorkplaceScenario> {
  const input = scenarioSpec.parse(raw);
  const sha256 = await scenarioSha(input);
  const tasks = input.tasks.map(t =>
    t.kind === "written-artifact"
      ? { ...t, wordRange: t.wordRange as [number, number] }
      : t.kind === "clarify-mcq"
        ? { ...t, choices: t.choices as [string, string, string] }
        : t,
  );
  return {
    ...input,
    phraseBank: input.phraseBank as [string, string][],
    collocations: input.collocations as [string, string][],
    tasks,
    sha256,
  };
}

export function isSurface(value: string): value is Surface {
  return (SURFACES as readonly string[]).includes(value);
}
export function isRoleLens(value: string): value is RoleLens {
  return (ROLE_LENSES as readonly string[]).includes(value);
}
