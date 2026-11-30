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

test("registry ships the M1+M2 lifecycle matrix (36 packs)", () => {
  const ids = workplaceContent.map(s => s.id).sort();
  assert.deepEqual(ids, [
    "async-message-devops", "async-message-project-manager",
    "code-review-backend", "code-review-frontend",
    "debug-help-backend", "demo-product-manager",
    "design-critique-backend", "design-critique-devops", "design-critique-frontend",
    "design-critique-fullstack", "design-critique-product-manager", "design-critique-qa",
    "kickoff-backend", "kickoff-devops", "kickoff-frontend", "kickoff-fullstack", "kickoff-qa",
    "postmortem-backend", "postmortem-devops",
    "requirement-clarify-fullstack", "requirement-clarify-product-manager", "requirement-clarify-qa",
    "retro-project-manager", "retro-qa",
    "standup-backend", "standup-devops", "standup-frontend", "standup-fullstack",
    "standup-product-manager", "standup-project-manager", "standup-qa",
    "test-case-review-backend", "test-case-review-qa", "triage-qa",
    "weekly-sync-fullstack", "weekly-sync-project-manager",
  ]);
});

test("seven switchable roles each carry at least two packs", () => {
  const roles = ["frontend", "backend", "fullstack", "qa", "devops", "project-manager", "product-manager"];
  for (const role of roles) {
    const count = workplaceContent.filter(s => s.roleLens === role).length;
    assert.ok(count >= 2, `${role} has ${count} packs`);
  }
});

test("content covers the product-development lifecycle surfaces", () => {
  const lifecycle = [
    "kickoff", "requirement-clarify", "design-critique", "test-case-review",
    "standup", "weekly-sync", "code-review", "debug-help", "triage",
    "async-message", "demo", "postmortem", "retro",
  ];
  const surfaces = new Set(workplaceContent.map(s => s.surface));
  for (const surface of lifecycle) assert.ok(surfaces.has(surface), surface);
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

test("kickoff covers the five engineering lenses, each with a spoken proposal turn", () => {
  const kickoffs = workplaceContent.filter(s => s.surface === "kickoff");
  assert.deepEqual(kickoffs.map(s => s.roleLens).sort(), ["backend", "devops", "frontend", "fullstack", "qa"]);
  for (const s of kickoffs) {
    assert.ok(s.tasks.some(t => t.kind === "spoken-turn"), s.id);
    assert.equal(s.rubricRef, "workplace-kickoff-v1", s.id);
  }
});

test("standup covers all seven switchable roles", () => {
  const roles = workplaceContent.filter(s => s.surface === "standup").map(s => s.roleLens).sort();
  assert.deepEqual(roles, ["backend", "devops", "frontend", "fullstack", "product-manager", "project-manager", "qa"]);
});

test("dev-cycle meeting surfaces each ship two complementary lenses", () => {
  const pairs = {
    "test-case-review": ["backend", "qa"], // dev补内部路径 + QA主持覆盖
    "weekly-sync": ["fullstack", "project-manager"], // 工作流汇报 + 项目状态
    "retro": ["project-manager", "qa"], // 主持闭环 + 质量视角贡献
  };
  for (const [surface, lenses] of Object.entries(pairs)) {
    const got = workplaceContent.filter(s => s.surface === surface).map(s => s.roleLens).sort();
    assert.deepEqual(got, lenses, surface);
  }
});

test("design critique covers six lenses, each with a distinct review angle", () => {
  const got = workplaceContent.filter(s => s.surface === "design-critique").map(s => s.roleLens).sort();
  assert.deepEqual(got, ["backend", "devops", "frontend", "fullstack", "product-manager", "qa"]);
});

test("each scenario's register ladders have all three rungs", () => {
  for (const s of workplaceContent) {
    for (const l of s.registerLadders) {
      assert.ok(l.direct && l.softened && l.diplomatic, s.id);
    }
  }
});
