// @vitest-environment node
/**
 * Pins what `.husky/pre-push` costs: a push starts no Playwright run unless its
 * author asks for one (ADR 0011). The full suite runs on GitHub, every night
 * and on each promotion pull request.
 *
 * The real hook runs in a throwaway folder, with a stand-in for the suite's
 * script that only says it was started.
 */
import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const HOOK = resolve(__dirname, "..", ".husky", "pre-push");
const STARTED = "suite started";

let root: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "pre-push-hook-"));
  mkdirSync(join(root, "scripts"));
  copyFileSync(HOOK, join(root, "pre-push"));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

/**
 * Runs the hook as husky does, with `sh -e`.
 *
 * @param runE2e - the value of `RUN_E2E`, or nothing to leave it unset
 * @param suiteExit - what the stand-in suite exits with
 */
function push(runE2e?: string, suiteExit = 0) {
  writeFileSync(
    join(root, "scripts", "e2e-pre-push.sh"),
    `echo "${STARTED}"\nexit ${suiteExit}\n`
  );
  const { RUN_E2E: _inherited, ...env } = process.env;
  return spawnSync("sh", ["-e", "pre-push"], {
    cwd: root,
    encoding: "utf8",
    env: runE2e === undefined ? env : { ...env, RUN_E2E: runE2e },
  });
}

describe(".husky/pre-push", () => {
  it("lets a push through without starting the Playwright suite", () => {
    const { status, stdout } = push();

    expect(status).toBe(0);
    expect(stdout).not.toContain(STARTED);
  });

  it("runs the suite when the author asks for it", () => {
    const { status, stdout } = push("1");

    expect(status).toBe(0);
    expect(stdout).toContain(STARTED);
  });

  it("blocks the push when the suite that was asked for fails", () => {
    expect(push("1", 1).status).toBe(1);
  });

  it("starts nothing for another value", () => {
    expect(push("0").stdout).not.toContain(STARTED);
  });
});
