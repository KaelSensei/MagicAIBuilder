// @vitest-environment node
/**
 * I-71 slice 6 (docs/product/specs/i71-speed-uptime-and-recovery.md, 2.5): a
 * failed Lighthouse run is re-run once inside the job, only a second failure
 * fails it, and every attempt's reports are kept.
 *
 * Runs the real script in a throwaway folder with a fake `pnpm` first on PATH.
 * The fake does what `pnpm lighthouse` (`lhci autorun`) does to the folder:
 * it deletes the `lhr-*` reports in `.lighthouseci/` (LHCI's collect step
 * does, unless `--additive`), writes one report for this attempt, then exits
 * with the outcome the test scripted for that attempt.
 */
import { spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

const SCRIPT = resolve(__dirname, "lighthouse-ci.sh");

/**
 * `pnpm` as the script calls it. `FAKE_OUTCOMES` lists one outcome per
 * attempt: `pass`, `fail`, or `crash` (fails before writing any report).
 */
const FAKE_PNPM = `#!/usr/bin/env bash
echo "$*" >> "$FAKE_PNPM_LOG"
attempt=$(wc -l < "$FAKE_PNPM_LOG")
read -r -a outcomes <<< "$FAKE_OUTCOMES"
outcome="\${outcomes[$((attempt - 1))]:-pass}"
[[ "$outcome" == "crash" ]] && exit 1
mkdir -p .lighthouseci
rm -f .lighthouseci/lhr-*.json
echo "{}" > ".lighthouseci/lhr-attempt-$attempt.json"
[[ "$outcome" == "pass" ]]
`;

interface Outcome {
  /** The script's exit code: the job step's result. */
  readonly code: number;
  /** What the script printed, which GitHub reads for workflow commands. */
  readonly output: string;
  /** One line per `pnpm` call, its arguments. */
  readonly calls: readonly string[];
  /** The files in each reports folder; absent when the folder is. */
  readonly reports: Readonly<Record<string, readonly string[]>>;
}

const workspaces: string[] = [];

afterEach(() => {
  for (const root of workspaces.splice(0))
    rmSync(root, { recursive: true, force: true });
});

/** A throwaway checkout holding the script and the fake `pnpm`. */
function workspace(): string {
  const root = mkdtempSync(join(tmpdir(), "lighthouse-ci-"));
  workspaces.push(root);
  mkdirSync(join(root, "scripts"));
  copyFileSync(SCRIPT, join(root, "scripts", "lighthouse-ci.sh"));
  mkdirSync(join(root, "fake-bin"));
  writeFileSync(join(root, "fake-bin", "pnpm"), FAKE_PNPM);
  chmodSync(join(root, "fake-bin", "pnpm"), 0o755);
  writeFileSync(join(root, "pnpm.log"), "");
  return root;
}

function filesIn(folder: string): readonly string[] | undefined {
  return existsSync(folder) ? readdirSync(folder).sort() : undefined;
}

/** Runs the script as the workflow does, with one outcome per attempt. */
function runScript(root: string, outcomes: readonly string[]): Outcome {
  const { status, stdout } = spawnSync("bash", ["scripts/lighthouse-ci.sh"], {
    cwd: root,
    encoding: "utf8",
    env: {
      ...process.env,
      PATH: `${join(root, "fake-bin")}:${process.env.PATH ?? ""}`,
      FAKE_PNPM_LOG: join(root, "pnpm.log"),
      FAKE_OUTCOMES: outcomes.join(" "),
    },
  });
  const reports: Record<string, readonly string[]> = {};
  for (const folder of [".lighthouseci", ".lighthouseci-first-attempt"]) {
    const files = filesIn(join(root, folder));
    if (files !== undefined) reports[folder] = files;
  }
  const calls = readFileSync(join(root, "pnpm.log"), "utf8")
    .split("\n")
    .filter(Boolean);
  return { code: status ?? -1, output: stdout, calls, reports };
}

describe("scripts/lighthouse-ci.sh — one re-run of a failed Lighthouse run", () => {
  it("runs Lighthouse once when the first run passes", () => {
    const outcome = runScript(workspace(), ["pass"]);

    expect(outcome).toMatchObject({ code: 0, calls: ["lighthouse"] });
  });

  it("re-runs a failed run once, and passes when the second run passes", () => {
    const outcome = runScript(workspace(), ["fail", "pass"]);

    expect(outcome).toMatchObject({
      code: 0,
      calls: ["lighthouse", "lighthouse"],
    });
  });

  it("pin: fails when the second run fails too, with no third run", () => {
    const outcome = runScript(workspace(), ["fail", "fail", "pass"]);

    expect(outcome).toMatchObject({
      code: 1,
      calls: ["lighthouse", "lighthouse"],
    });
  });

  it("keeps the first attempt's reports beside the second's", () => {
    const outcome = runScript(workspace(), ["fail", "pass"]);

    expect(outcome.reports).toEqual({
      ".lighthouseci": ["lhr-attempt-2.json"],
      ".lighthouseci-first-attempt": ["lhr-attempt-1.json"],
    });
  });

  it("replaces the first-attempt reports an earlier run left behind", () => {
    const root = workspace();
    mkdirSync(join(root, ".lighthouseci-first-attempt"));
    writeFileSync(join(root, ".lighthouseci-first-attempt", "stale.json"), "");

    const outcome = runScript(root, ["fail", "pass"]);

    expect(outcome.reports[".lighthouseci-first-attempt"]).toEqual([
      "lhr-attempt-1.json",
    ]);
  });

  it("pin: re-runs a first attempt that failed before writing any report", () => {
    const outcome = runScript(workspace(), ["crash", "pass"]);

    expect(outcome).toMatchObject({
      code: 0,
      calls: ["lighthouse", "lighthouse"],
      reports: { ".lighthouseci": ["lhr-attempt-2.json"] },
    });
  });

  it("warns on the run's summary that the first run failed, though the job passes", () => {
    const outcome = runScript(workspace(), ["fail", "pass"]);

    expect(outcome.output).toMatch(
      /^::warning title=Lighthouse::The first Lighthouse run failed/m
    );
  });
});

describe(".github/workflows/lighthouse.yml", () => {
  const workflow = readFileSync(
    resolve(__dirname, "..", ".github", "workflows", "lighthouse.yml"),
    "utf8"
  );

  it("runs Lighthouse through this script, and uploads both attempts' reports", () => {
    expect(workflow).toMatch(/^\s+run: bash scripts\/lighthouse-ci\.sh$/m);
    expect(workflow).not.toMatch(/^\s+run: pnpm lighthouse$/m);
    expect(workflow).toMatch(/^\s+\.lighthouseci\/$/m);
    expect(workflow).toMatch(/^\s+\.lighthouseci-first-attempt\/$/m);
  });
});
