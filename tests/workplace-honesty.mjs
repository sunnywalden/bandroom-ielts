// V2 workplace honesty rules: no band mapping, no proficiency-level claim, no
// fabricated colleague reaction, and evidence must cite the learner's wording.
import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";

const root = pathToFileURL(process.cwd() + "/");
const mock = source => ({ url: "data:text/javascript," + encodeURIComponent(source), shortCircuit: true });
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === "cloudflare:workers") return mock("export const env={}");
    if (specifier.startsWith("@/")) return { url: new URL(specifier.slice(2) + ".ts", root).href, shortCircuit: true };
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !specifier.endsWith(".ts") && context.parentURL?.startsWith(root.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { workplaceContentViolation } = await import("../lib/workplace/content-rules.ts");
const response = "Yesterday I wrapped up the retry logic. I'm blocked on staging credentials.";

test("IELTS band mapping is rejected in workplace feedback", () => {
  for (const feedback of [
    "This is equivalent to IELTS band 7.0.",
    "Your writing band 6.5 here.",
    "口语总分 7 的水平。",
    "相当于雅思 6.5 分。",
  ]) {
    const v = workplaceContentViolation({ feedback, evidence: "wrapped up the retry logic", response });
    assert.equal(v?.code, "workplace_band_mapping", feedback);
  }
});

test("proficiency-level claims are rejected", () => {
  for (const feedback of [
    "你已达到 C1 水平。",
    "You've reached fluent level in standups.",
    "This is equivalent to C1.",
    "你的英语相当于母语水平。",
  ]) {
    const v = workplaceContentViolation({ feedback, evidence: "wrapped up the retry logic", response });
    assert.equal(v?.code, "workplace_level_claim", feedback);
  }
});

test("fabricated colleague reactions are rejected", () => {
  for (const feedback of [
    "Your teammate said the update was clear.",
    "同事认为你说清楚了 blocker。",
    "Your manager felt this was concise.",
  ]) {
    const v = workplaceContentViolation({ feedback, evidence: "wrapped up the retry logic", response });
    assert.equal(v?.code, "workplace_fabricated_colleague", feedback);
  }
});

test("evidence must cite the learner's own wording", () => {
  const v = workplaceContentViolation({
    feedback: "Clear structure.", evidence: "something entirely unrelated to the answer", response,
  });
  assert.equal(v?.code, "uncited_evidence");
});

test("honest task-dimension feedback that cites the learner passes", () => {
  const v = workplaceContentViolation({
    feedback: "Clarity is strong: 'wrapped up the retry logic' uses the correct completed tense. For register, soften the blocker request.",
    evidence: "wrapped up the retry logic",
    response,
  });
  assert.equal(v, null);
});

test("empty learner response cannot be cited and passes (no fabrication possible)", () => {
  const v = workplaceContentViolation({ feedback: "Add a blocker.", evidence: "general advice", response: "" });
  assert.equal(v, null);
});
