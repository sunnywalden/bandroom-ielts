// V3 C2: 50-sample parity check between TS workplaceContentViolation / workplaceCriteriaGaps
// and Python runner/content_rules.py (workplace_content_violation / workplace_criteria_gaps).
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";

const root = pathToFileURL(process.cwd() + "/");
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { workplaceContentViolation, workplaceCriteriaGaps } = await import("../lib/workplace/content-rules.ts");

const RESPONSE_A = "I shipped the retry patch today and I'll roll it out after QA signs off at 4 PM.";
const CRITERIA_A = ["给出当前进展或具体结果", "说明下一步动作与时间点"];

const samples = [
  // Clean cases
  { feedback: "给出当前进展或具体结果：观察到。\n说明下一步动作与时间点：观察到。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "给出当前进展或具体结果：未观察。\n说明下一步动作与时间点：观察到。", evidence: `"roll it out after QA signs off"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Clean audio observation with 给出当前进展或具体结果 and 说明下一步动作与时间点.", evidence: "recordingId rec-123", response: "", recordingId: "rec-123", criteria: CRITERIA_A },
  { feedback: "引用原话 \"retry patch today\" 并对齐 给出当前进展或具体结果 与 说明下一步动作与时间点。", evidence: "rec-124", response: "retry patch today", recordingId: "rec-124", criteria: CRITERIA_A },
  { feedback: "7.05 ms latency is mentioned without any score; 给出当前进展或具体结果 / 说明下一步动作与时间点.", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: CRITERIA_A },

  // Band mapping violations
  { feedback: "Overall IELTS 7.5.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Estimated Band 6.5.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "This sounds like band: 8.0.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "相当于雅思 7 分水平", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Speaking band is 7.0", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Writing band: 6.0", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "总分 7.5 很稳", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "口语总分约为 6.5", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "分数为 8", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "IELTS = 7.0.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },

  // Level claim violations
  { feedback: "你已达到 C1 水平。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "相当于流利母语表达。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Reached CEFR B2 here.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Equivalent to native proficiency.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "At the level of advanced English.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "具备精通水平。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "已达流利标准。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "等同于 C2 水平。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "达到高级英语。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Reached fluent delivery.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },

  // Fabricated colleague reaction
  { feedback: "Your manager felt satisfied.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Your colleague said that it helps.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "同事觉得你的表达很清楚。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "经理认为这个方案可以推进。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "The reviewer responded positively -> your reviewer responded well.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "主管表示同意。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "团队反应很好。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Your lead thinks this makes sense.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "队友认为非常合适。", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Your teammate reacted calmly.", evidence: `"shipped the retry patch today"`, response: RESPONSE_A, criteria: CRITERIA_A },

  // Uncited evidence
  { feedback: "给出当前进展或具体结果\n说明下一步动作与时间点", evidence: `"totally unrelated words here"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "给出当前进展或具体结果", evidence: "", response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "Good attempt", evidence: `"did not quote learner"`, response: "Please confirm whether we need a rollback window tomorrow.", criteria: ["Confirm rollback"] },
  { feedback: "Good attempt", evidence: "missing id", response: "We fixed the cache key bug in staging.", recordingId: "rec-999", criteria: [] },

  // Criteria gaps variations (11 cases -> total 50!)
  { feedback: "仅覆盖 给出当前进展或具体结果。", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "仅覆盖 说明下一步动作与时间点。", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "未提及任何标准。", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "给出当前 进展 或具体结果\n说明 下一步动作 与时间点", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: CRITERIA_A },
  { feedback: "All clear", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: [] },
  { feedback: "State clear decision early: observed.", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: ["State clear decision early", "Give ETA"] },
  { feedback: "State clear decision early\nGive\nETA", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: ["State clear decision early", "Give ETA"] },
  { feedback: "Check rollback plan\nOwner assigned", evidence: `"shipped the retry patch"`, response: RESPONSE_A, criteria: ["Check rollback plan", "Owner assigned", "Confirm test scope"] },
  { feedback: "说明影响范围：观察到\n给出缓解措施：未观察", evidence: `"We mitigated traffic by draining node B."`, response: "We mitigated traffic by draining node B.", criteria: ["说明影响范围", "给出缓解措施"] },
  { feedback: "给出缓解措施：观察到", evidence: `"We mitigated traffic by draining node B."`, response: "We mitigated traffic by draining node B.", criteria: ["说明影响范围", "给出缓解措施"] },
  { feedback: "明确拒绝不合理截止时间；提出可行替代方案。", evidence: `"Friday is tight, how about Monday?"`, response: "Friday is tight, how about Monday?", criteria: ["明确拒绝不合理截止时间", "提出可行替代方案"] },
];

assert.equal(samples.length, 50, "must test 50 samples");

const pyScript = `
import json, sys
from runner import content_rules
items = json.loads(sys.stdin.read())
out = []
for s in items:
    v = content_rules.workplace_violation(
        s["feedback"],
        s["evidence"],
        s["response"],
        recording_id=s.get("recordingId"),
    )
    gaps = content_rules.workplace_criteria_gaps(s["feedback"], s.get("criteria", []))
    out.append({"code": v[0] if v else None, "gaps": gaps})
print(json.dumps(out))
`;

test("TS workplaceContentViolation and workplaceCriteriaGaps match Python runner/content_rules.py across 50 samples", () => {
  const raw = execFileSync("python3", ["-c", pyScript], {
    input: JSON.stringify(samples),
    encoding: "utf8",
  });
  const pyResults = JSON.parse(raw);
  assert.equal(pyResults.length, samples.length);

  for (let i = 0; i < samples.length; i++) {
    const s = samples[i];
    const tsV = workplaceContentViolation({
      feedback: s.feedback,
      evidence: s.evidence,
      response: s.response,
      recordingId: s.recordingId,
    });
    const tsGaps = workplaceCriteriaGaps(s.feedback, s.criteria ?? []);
    assert.equal(tsV ? tsV.code : null, pyResults[i].code, `sample #${i} violation mismatch`);
    assert.deepEqual(tsGaps, pyResults[i].gaps, `sample #${i} criteria gaps mismatch`);
  }
});
