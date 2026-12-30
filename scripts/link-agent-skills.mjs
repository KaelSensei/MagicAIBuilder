// Links `.claude/skills` to `.agents/skills`, so that Claude Code loads the
// repository's skills in this checkout. `.agents/` is the committed source of
// truth (README, "AI Agent Configuration"); `.claude/` is gitignored, so a new
// clone or worktree had no link and its agents loaded none of the skills.
// Run by `pnpm install` (the `prepare` script), which every worktree needs.
//
// Usage: node scripts/link-agent-skills.mjs
// It never fails the install: a link it cannot make prints a note and exits 0.
import { existsSync, lstatSync, mkdirSync, symlinkSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/**
 * @typedef {"created" | "present" | "no-skills"} LinkOutcome
 *   created: the link was made; present: `.claude/skills` already exists (link,
 *   folder or file) and is left as it is; no-skills: the checkout has no
 *   `.agents/skills` to link to.
 */

/**
 * Makes `<root>/.claude/skills` point at `<root>/.agents/skills`.
 *
 * On Windows the link is a directory junction, which needs no administrator
 * right or developer mode; elsewhere it is a relative symbolic link, so the
 * checkout can move. Anything already at `.claude/skills` is kept, since an
 * owner may have set it up by hand.
 *
 * @param {string} root The checkout's top folder.
 * @returns {LinkOutcome}
 * @throws When the file system refuses to create the folder or the link.
 */
export function linkAgentSkills(root) {
  const skills = join(root, ".agents", "skills");
  if (!existsSync(skills)) return "no-skills";

  const link = join(root, ".claude", "skills");
  if (isPresent(link)) return "present";

  mkdirSync(join(root, ".claude"), { recursive: true });
  if (process.platform === "win32") {
    symlinkSync(resolve(skills), link, "junction");
  } else {
    symlinkSync(join("..", ".agents", "skills"), link);
  }
  return "created";
}

/**
 * Whether anything, a dangling link included, already sits at `path`.
 * `existsSync` follows links, so it reports a dangling one as absent.
 *
 * @param {string} path
 * @returns {boolean}
 */
function isPresent(path) {
  try {
    lstatSync(path);
    return true;
  } catch {
    return false;
  }
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const outcome = linkAgentSkills(process.cwd());
    if (outcome === "created")
      console.log("Linked .claude/skills to .agents/skills.");
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(`Could not link .claude/skills to .agents/skills: ${reason}`);
  }
}
