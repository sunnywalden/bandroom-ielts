#!/usr/bin/env node
// V3 B2: idempotent seed of the workplace scenario registry into
// `workplace_scenarios_global`.
//
//   node --experimental-strip-types scripts/seed-workplace.mjs --dry-run
//   node --experimental-strip-types scripts/seed-workplace.mjs --apply \
//     --database bandroom-prod --remote
//
// The script validates every registry pack with parseScenario (shape + SHA),
// emits INSERT statements that never update an existing row, applies them with
// `wrangler d1 execute`, and then re-reads the table to verify every
// (id, version, sha256) is present. A SHA owned by another id is a failure,
// never a silent skip. Credentials come from the environment / wrangler config;
// nothing is printed.
import { mkdirSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const rootUrl = pathToFileURL(root);
const outDir = join(root, ".sites-runtime");
const defaultOut = join(outDir, "seed-workplace.sql");
const wranglerBin = join(root, "node_modules/wrangler/bin/wrangler.js");

function argValue(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}
const flags = new Set(process.argv.slice(2).filter(value => value.startsWith("--")));
const apply = flags.has("--apply");
const database = argValue("--database", "bandroom-prod");
const local = flags.has("--local");
const outFile = argValue("--out", defaultOut);

// Resolve the app's `@/` imports and extensionless relative imports while
// importing the TypeScript registry. This mirrors the test harness and keeps
// the seed derived from the same source the app ships.
registerHooks({
  resolve(specifier, context, next) {
    if (specifier.startsWith("@/")) {
      return { url: new URL(specifier.slice(2) + ".ts", rootUrl).href, shortCircuit: true };
    }
    if ((specifier.startsWith("./") || specifier.startsWith("../"))
      && !/\.[a-z]+$/i.test(specifier) && context.parentURL?.startsWith(rootUrl.href)
      && !context.parentURL.includes("node_modules")) {
      return { url: new URL(specifier + ".ts", context.parentURL).href, shortCircuit: true };
    }
    return next(specifier, context);
  },
});

const { seedableWorkplaceContent } = await import("../lib/workplace/content/index.ts");
const { parseScenario } = await import("../lib/workplace/scenario.ts");

function sqlString(value) {
  return "'" + String(value).replace(/'/g, "''") + "'";
}

export function buildSeedSql(scenarios, now = new Date().toISOString()) {
  const lines = [
    "-- V3 B2 workplace seed. Generated from lib/workplace/content/index.ts.",
    "-- Idempotent: existing (id, version) rows are never updated; a SHA owned by",
    "-- another id is guarded out and then reported by the post-seed verification.",
  ];
  for (const scenario of scenarios) {
    const payload = JSON.stringify(scenario);
    lines.push(
      "INSERT INTO workplace_scenarios_global " +
      "(id, version, sha256, surface, role_lens, level, payload_json, provenance, created_at) " +
      "SELECT " +
      [
        sqlString(scenario.id),
        sqlString(scenario.version),
        sqlString(scenario.sha256),
        sqlString(scenario.surface),
        sqlString(scenario.roleLens),
        scenario.level ? sqlString(scenario.level) : "NULL",
        sqlString(payload),
        sqlString(scenario.provenance),
        sqlString(now),
      ].join(", ") +
      " WHERE NOT EXISTS (SELECT 1 FROM workplace_scenarios_global WHERE sha256=" +
      sqlString(scenario.sha256) + " AND id<>" + sqlString(scenario.id) + ")" +
      " ON CONFLICT(id, version) DO NOTHING;",
    );
  }
  return lines.join("\n") + "\n";
}

async function main() {
  const scenarios = await Promise.all(seedableWorkplaceContent.map(entry => parseScenario(entry)));
  const sql = buildSeedSql(scenarios);
  mkdirSync(dirname(outFile), { recursive: true });
  writeFileSync(outFile, sql);
  console.log(`validated ${scenarios.length} scenarios; wrote ${outFile}`);
  if (!apply) {
    console.log("dry-run only; pass --apply to write the global catalog");
    return;
  }
  const execute = [wranglerBin, "d1", "execute", database, "--yes", "--file", outFile];
  if (!local) execute.push("--remote");
  const result = spawnSync(process.execPath, execute, { stdio: "inherit" });
  if (result.status !== 0) {
    console.error("seed failed: wrangler d1 execute returned non-zero");
    process.exit(result.status ?? 1);
  }
  await verify(scenarios);
}

async function verify(scenarios) {
  const command = [
    wranglerBin, "d1", "execute", database, "--command",
    "SELECT id, version, sha256 FROM workplace_scenarios_global", "--json",
  ];
  if (!local) command.push("--remote");
  const result = spawnSync(process.execPath, command, { encoding: "utf8" });
  if (result.status !== 0) {
    console.error("post-seed verification failed to read the catalog");
    process.exit(1);
  }
  // wrangler may print banners before the JSON array; take the last JSON block.
  const start = result.stdout.indexOf("[\n");
  if (start < 0) {
    console.error("post-seed verification could not parse wrangler output");
    process.exit(1);
  }
  const payload = JSON.parse(result.stdout.slice(start));
  const rows = payload?.[0]?.results ?? [];
  const stored = new Map(rows.map(row => [`${row.id}\u0000${row.version}`, row.sha256]));
  let failed = 0;
  for (const scenario of scenarios) {
    const key = `${scenario.id}\u0000${scenario.version}`;
    const sha = stored.get(key);
    if (!sha) {
      console.error(`missing global row: ${scenario.id}@${scenario.version} (possible SHA collision)`);
      failed += 1;
    } else if (sha !== scenario.sha256) {
      console.error(`sha mismatch: ${scenario.id}@${scenario.version}`);
      failed += 1;
    }
  }
  if (failed) process.exit(1);
  console.log(`verified ${scenarios.length} global rows; SHA matches the registry`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
