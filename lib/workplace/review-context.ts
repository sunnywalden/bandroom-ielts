// V2 workplace track — frozen review context (deep module, pure).
//
// Builds the workplace branch of FrozenReview.context. The IELTS reviewContext()
// in lib/review-context.ts is NOT touched (byte-identical, zero regression). The
// runner reads contextKind to select the workplace rubric; successCriteria and
// rubricRef come from the published scenario (server-authoritative), never from
// the client submission.
import type { WorkplaceScenario, WorkplaceTask } from "./scenario";

export type WorkplaceReviewContext = {
  contextKind: "workplace";
  scenarioId: string;
  scenarioSha256: string;
  surface: WorkplaceScenario["surface"];
  roleLens: WorkplaceScenario["roleLens"];
  rubricRef: string;
  successCriteria: string[];
  registerLadders: WorkplaceScenario["registerLadders"];
  taskKind: WorkplaceTask["kind"];
  taskBrief: string;
  genre?: string;
  wordRange?: [number, number];
  structureHints?: string[];
  timeLimitSec?: number;
  // clarify-mcq decoding (mirrors IELTS option-index handling).
  prompt?: string;
  choices?: [string, string, string];
  correctChoice?: { index: number; letter: string; text: string };
};

export function workplaceReviewContext(scenario: WorkplaceScenario, taskIndex: number): WorkplaceReviewContext {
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
    registerLadders: scenario.registerLadders,
    taskKind: task.kind,
  };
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
