// V2 workplace track — frozen review context (deep module, pure).
//
// Builds the workplace branch of FrozenReview.context. The IELTS reviewContext()
// in lib/review-context.ts is NOT touched (byte-identical, zero regression). The
// runner reads contextKind to select the workplace rubric; successCriteria and
// rubricRef come from the published scenario (server-authoritative), never from
// the client submission.
import type { ConversationTurn, MeetingTurn, WorkplaceScenario, WorkplaceTask } from "./scenario";
import type { CustomMeetingContext } from "./custom-context";

export type WorkplaceReviewContext = {
  contextKind: "workplace";
  scenarioId: string;
  scenarioSha256: string;
  surface: WorkplaceScenario["surface"];
  roleLens: WorkplaceScenario["roleLens"];
  rubricRef: string;
  successCriteria: string[];
  collocations?: [string, string][];
  registerLadders: WorkplaceScenario["registerLadders"];
  taskKind: WorkplaceTask["kind"];
  taskBrief: string;
  // Phase C4 (V3.0): optional sanitized learner-supplied context for tomorrow's
  // actual meeting. Untrusted data only — never overrides successCriteria.
  customBrief?: CustomMeetingContext;
  genre?: string;
  wordRange?: [number, number];
  structureHints?: string[];
  timeLimitSec?: number;
  // clarify-mcq decoding (mirrors IELTS option-index handling).
  prompt?: string;
  choices?: [string, string, string];
  correctChoice?: { index: number; letter: string; text: string };
  // Conversation simulation: the authored script slice up to (not including)
  // the learner turn under review, plus that turn's brief. Counterpart lines
  // are SIMULATION context for the rubric — never observations of real people.
  conversation?: {
    title: string;
    roles: { key: string; label: string }[];
    history: ConversationTurn[];
    learnerTurn: { index: number; brief: string; timeLimitSec: number; focus: string[] };
  };
  // Realistic meeting simulation: the scripted meeting slice up to (not
  // including) the learner act under review. `say` turns are SIMULATION
  // context (TTS-voiced scripted participants), never real-person observations.
  meeting?: {
    title: string;
    setting: string;
    roles: { key: string; label: string; voice?: string }[];
    history: MeetingTurn[];
    learnerAct: { index: number; expect: "update" | "answer" | "ask"; brief: string; timeLimitSec: number; focus: string[]; to?: string };
  };
};

export function workplaceReviewContext(
  scenario: WorkplaceScenario,
  taskIndex: number,
  turnIndex?: number,
  customContext?: CustomMeetingContext,
): WorkplaceReviewContext {
  const task = scenario.tasks[taskIndex];
  if (!task) throw new Error("workplace_task_index_out_of_range");
  const base = {
    contextKind: "workplace" as const,
    scenarioId: scenario.id,
    scenarioSha256: scenario.sha256,
    surface: scenario.surface,
    roleLens: scenario.roleLens,
    rubricRef: scenario.rubricRef,
    successCriteria: scenario.successCriteria,
    ...(scenario.collocations.length ? { collocations: scenario.collocations } : {}),
    registerLadders: scenario.registerLadders,
    taskKind: task.kind,
    ...(customContext ? { customBrief: customContext } : {}),
  };
  if (task.kind === "meeting") {
    if (turnIndex === undefined || !Number.isInteger(turnIndex)) throw new Error("workplace_meeting_turn_required");
    const act = task.turns[turnIndex];
    if (!act || act.kind !== "act") throw new Error("workplace_meeting_turn_not_act");
    return {
      ...base,
      taskBrief: act.brief,
      timeLimitSec: act.timeLimitSec,
      meeting: {
        title: task.title,
        setting: task.setting,
        roles: task.roles,
        history: task.turns.slice(0, turnIndex),
        learnerAct: { index: turnIndex, expect: act.expect, brief: act.brief, timeLimitSec: act.timeLimitSec, focus: act.focus, ...(act.to ? { to: act.to } : {}) },
      },
    };
  }
  if (task.kind === "conversation") {
    if (turnIndex === undefined || !Number.isInteger(turnIndex)) throw new Error("workplace_conversation_turn_required");
    const turn = task.turns[turnIndex];
    if (!turn || turn.kind !== "learner") throw new Error("workplace_conversation_turn_not_learner");
    return {
      ...base,
      taskBrief: turn.brief,
      timeLimitSec: turn.timeLimitSec,
      conversation: {
        title: task.title,
        roles: task.roles,
        history: task.turns.slice(0, turnIndex),
        learnerTurn: { index: turnIndex, brief: turn.brief, timeLimitSec: turn.timeLimitSec, focus: turn.focus },
      },
    };
  }
  if (task.kind === "spoken-turn") {
    return { ...base, taskBrief: task.brief, timeLimitSec: task.timeLimitSec };
  }
  if (task.kind === "written-artifact") {
    return { ...base, taskBrief: task.brief, genre: task.genre, wordRange: task.wordRange, structureHints: task.structureHints };
  }
  const letter = "ABC"[task.answer];
  return {
    ...base,
    taskBrief: task.prompt,
    prompt: task.prompt,
    choices: task.choices,
    correctChoice: { index: task.answer, letter, text: task.choices[task.answer] },
  };
}
