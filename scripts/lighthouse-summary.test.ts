// @vitest-environment node
/** Runs the real script in a throwaway folder that holds made-up reports. */
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, expect, it } from "vitest";

const SCRIPT = resolve(__dirname, "lighthouse-summary.sh");

let workspace = "";

beforeEach(() => {
  workspace = mkdtempSync(join(tmpdir(), "lighthouse-summary-"));
});
afterEach(() => rmSync(workspace, { recursive: true, force: true }));

function writeReport(folder: string, path: string, lcp: number): void {
  mkdirSync(join(workspace, folder), { recursive: true });
  const report = {
    requestedUrl: `http://localhost:3000${path}`,
    categories: {
      performance: { score: 0.93 },
      accessibility: { score: 1 },
      "best-practices": { score: 0.96 },
      seo: { score: 1 },
    },
    audits: {
      "largest-contentful-paint": { numericValue: lcp },
      "cumulative-layout-shift": { numericValue: 0.01234 },
    },
  };
  writeFileSync(
    join(workspace, folder, `lhr-${lcp}.json`),
    JSON.stringify(report)
  );
}

function summary(): string {
  const run = spawnSync("bash", [SCRIPT], { cwd: workspace, encoding: "utf8" });
  expect(run.stderr).toBe("");
  expect(run.status).toBe(0);
  return run.stdout;
}

it("lists every run's scores and Core Web Vitals", () => {
  writeReport(".lighthouseci", "/deck/audit-deck-1", 811.4);
  writeReport(".lighthouseci", "/", 377.6);

  const printed = summary();

  expect(printed).toContain("| / | 93 | 100 | 96 | 100 | 378 | 0.012 |");
  expect(printed).toContain(
    "| /deck/audit-deck-1 | 93 | 100 | 96 | 100 | 811 | 0.012 |"
  );
  expect(printed).not.toContain("First attempt");
});

it("lists the failed first attempt apart from the run that decided", () => {
  writeReport(".lighthouseci-first-attempt", "/fr", 2_600);
  writeReport(".lighthouseci", "/fr", 400);

  expect(summary()).toMatch(
    /First attempt, which failed[\s\S]*\| 2600 \|[\s\S]*every run[\s\S]*\| 400 \|/
  );
});

it("says so when the audit stopped before it measured a page", () => {
  expect(summary()).toContain("No report in .lighthouseci");
});
