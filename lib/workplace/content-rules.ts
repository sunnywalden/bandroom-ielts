// V2 workplace track — honesty content rules (deep module, pure).
//
// Workplace feedback asserts task-success dimensions (clarity / register /
// precision / actionability / structure) and MUST cite the learner's own wording.
// It may NEVER: map to an IELTS band, claim a proficiency level ("达到 C1 / 流利
// 水平"), or fabricate a colleague's reaction. T2 phoneme assertions stay retired;
// the grounded audio path (T1 prosody + T3 self-listen) is reused unchanged.
//
// Mirrored server-side in runner/content_rules.py (workplace branch).
import { citesLearnerText, type ContentRuleViolation } from "@/lib/content-rules";

export type WorkplaceViolationCode =
  | "workplace_band_mapping"
  | "workplace_level_claim"
  | "workplace_fabricated_colleague"
  | "uncited_evidence";

export type WorkplaceContentViolation = { code: WorkplaceViolationCode; message: string };

// Allow a sentence-final period ("band 7.0.") while still refusing to match a
// prefix of a longer decimal ("7" inside "7.05"). Workplace feedback is prose,
// so band claims frequently end a sentence.
const BAND_NUMBER = "(?:[0-8](?:[.]5|[.]0)?|9(?:[.]0)?)(?![0-9])(?![.][0-9])";
// Any IELTS band mapping in workplace feedback is forbidden (no stage exemption).
const BAND_TERM = "(?:band|ielts|雅思|总分|分数|写作|作文|口语总分|speaking band|writing band)";
const LEVEL_CLAIM =
  /(?:达到|相当于|等同于|具备|已达|reach(?:ed)?|equivalent to|at the level of)\s*(?:of\s*)?(?:C[12]|B[12]|A[12]|CEFR|高级|中级|精通|流利|母语|native|fluen(?:t|cy)|advanced|proficien(?:t|cy)|near-native)/i;
// Attributing a reaction/quote to a colleague the model cannot have observed.
const FABRICATED_COLLEAGUE =
  /(?:your\s+(?:teammate|colleague|manager|team|reviewer|lead)|(?:同事|队友|经理|团队|评审|主管))\s*(?:said|says|said that|felt|feels|thinks|thought|reacted|responded|认为|说|觉得|反应|回应|表示)/i;

function bandMapping(claim: string): boolean {
  return new RegExp(
    BAND_TERM + "(?:\\s*(?:[:：=]|is|was|would be|estimated at|score|为|得分|约为|约|相当于|是|大约))*\\s*" + BAND_NUMBER,
    "i",
  ).test(claim);
}

export function workplaceContentViolation(input: {
  feedback: string;
  evidence: string;
  /** The learner's submitted text; required for citation auditing. */
  response: string;
  /** Audio attempts: grounded evidence is the prosody record + recordingId by
   *  design; the learner-word citation lives in the feedback's precise-quote
   *  section. Naming the recording OR quoting the learner satisfies the rule
   *  (mirrors runner/content_rules.py and the shared _require_citation convention). */
  recordingId?: string;
}): WorkplaceContentViolation | null {
  const claim = [input.feedback, input.evidence].join(" ");
  if (bandMapping(claim)) {
    return {
      code: "workplace_band_mapping",
      message: "Workplace feedback uses task-success dimensions, never an IELTS band. Describe clarity/register/precision/actionability/structure instead.",
    };
  }
  if (LEVEL_CLAIM.test(claim)) {
    return {
      code: "workplace_level_claim",
      message: "Do not claim a proficiency level (CEFR / 流利 / 母语). Report observable task success only.",
    };
  }
  if (FABRICATED_COLLEAGUE.test(claim)) {
    return {
      code: "workplace_fabricated_colleague",
      message: "Do not fabricate a colleague's reaction or quote. The coach only observes the learner's submitted text/audio.",
    };
  }
  const cited = input.recordingId
    ? input.evidence.includes(input.recordingId)
      || citesLearnerText(input.feedback, input.response)
      || citesLearnerText(input.evidence, input.response)
    : citesLearnerText(input.evidence, input.response);
  if (!cited) {
    return {
      code: "uncited_evidence",
      message: "Evidence must quote the learner's own wording so the review is auditable.",
    };
  }
  return null;
}

/**
 * Success criteria the feedback failed to address verbatim (mirrors
 * runner/content_rules.py `workplace_criteria_gaps`). Normalises whitespace so
 * line-wrapping a criterion label does not trigger a false gap.
 */
export function workplaceCriteriaGaps(feedback: string, criteria: readonly string[]): string[] {
  const normalized = (feedback || "").replace(/\s+/g, "");
  const gaps: string[] = [];
  for (const criterion of criteria) {
    const label = String(criterion ?? "").replace(/\s+/g, "");
    if (label && !normalized.includes(label)) gaps.push(String(criterion));
  }
  return gaps;
}

// Re-export for callers that want the shared type.
export type { ContentRuleViolation };
