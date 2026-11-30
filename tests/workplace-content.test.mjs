// V2 authored scenario content: every pack must pass the contract, be original/
// synthetic, and carry task-success criteria (never IELTS band wording).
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

const { workplaceContent } = await import("../lib/workplace/content/index.ts");
const { parseScenario } = await import("../lib/workplace/scenario.ts");

test("registry ships the M1+M2 first slices (standup + triage)", () => {
  const ids = workplaceContent.map(s => s.id).sort();
  assert.deepEqual(ids, ["standup-fullstack", "triage-qa"]);
});

test("every authored scenario passes the contract and is content-addressed", async () => {
  for (const input of workplaceContent) {
    const scenario = await parseScenario(input);
    assert.match(scenario.sha256, /^[0-9a-f]{64}$/, input.id);
    assert.ok(["original", "synthetic"].includes(scenario.provenance), input.id);
    assert.ok(scenario.successCriteria.length >= 1, input.id);
    assert.ok(scenario.tasks.length >= 1, input.id);
  }
});

test("role lenses target technical engineers first (fullstack + qa)", () => {
  const lenses = new Set(workplaceContent.map(s => s.roleLens));
  assert.ok(lenses.has("fullstack"));
  assert.ok(lenses.has("qa"));
});

test("success criteria never use IELTS band wording", () => {
  for (const s of workplaceContent) {
    for (const c of s.successCriteria) {
      assert.ok(!/band|雅思|总分|分数/i.test(c), `${s.id}: ${c}`);
    }
  }
});

test("triage pack includes a bug-report ticket and an evidence-based MCQ", async () => {
  const triage = await parseScenario(workplaceContent.find(s => s.id === "triage-qa"));
  const genres = triage.tasks.filter(t => t.kind === "written-artifact").map(t => t.genre);
  assert.ok(genres.includes("ticket"));
  const mcq = triage.tasks.find(t => t.kind === "clarify-mcq");
  assert.equal(mcq.answer, 1); // the evidence-based justification
  assert.equal(mcq.choices.length, 3);
});

test("each scenario's register ladders have all three rungs", () => {
  for (const s of workplaceContent) {
    for (const l of s.registerLadders) {
      assert.ok(l.direct && l.softened && l.diplomatic, s.id);
    }
  }
});
