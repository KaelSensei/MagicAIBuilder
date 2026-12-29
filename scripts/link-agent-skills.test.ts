// @vitest-environment node
/**
 * Pins the link `pnpm install` makes from `.claude/skills` to `.agents/skills`.
 * Claude Code reads skills from `.claude/skills` only; `.claude/` is
 * gitignored, so every new clone or worktree lacked the link and its agents
 * loaded none of the repository's skills.
 */
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { linkAgentSkills } from "./link-agent-skills.mjs";

let checkout = "";

beforeEach(() => {
  checkout = mkdtempSync(join(tmpdir(), "link-agent-skills-"));
});

afterEach(() => {
  rmSync(checkout, { recursive: true, force: true });
});

/** Writes one skill into the checkout's `.agents/skills`. */
function withSkill(name: string, body: string): void {
  mkdirSync(join(checkout, ".agents", "skills", name), { recursive: true });
  writeFileSync(join(checkout, ".agents", "skills", name, "SKILL.md"), body);
}

describe("linkAgentSkills", () => {
  it("links .claude/skills so the repository's skills read through it", () => {
    withSkill("verify", "# Verify");
    mkdirSync(join(checkout, ".claude"));

    expect(linkAgentSkills(checkout)).toBe("created");
    expect(
      readFileSync(
        join(checkout, ".claude", "skills", "verify", "SKILL.md"),
        "utf8"
      )
    ).toBe("# Verify");
  });

  it("creates the .claude folder when the checkout has none", () => {
    withSkill("tdd", "# TDD");

    expect(linkAgentSkills(checkout)).toBe("created");
    expect(
      readFileSync(
        join(checkout, ".claude", "skills", "tdd", "SKILL.md"),
        "utf8"
      )
    ).toBe("# TDD");
  });

  it("leaves an existing .claude/skills as it is", () => {
    withSkill("tdd", "# TDD");
    mkdirSync(join(checkout, ".claude", "skills", "mine"), { recursive: true });
    writeFileSync(
      join(checkout, ".claude", "skills", "mine", "SKILL.md"),
      "# Mine"
    );

    expect(linkAgentSkills(checkout)).toBe("present");
    expect(
      readFileSync(
        join(checkout, ".claude", "skills", "mine", "SKILL.md"),
        "utf8"
      )
    ).toBe("# Mine");
  });

  it("does nothing in a checkout without .agents/skills", () => {
    expect(linkAgentSkills(checkout)).toBe("no-skills");
  });
});
