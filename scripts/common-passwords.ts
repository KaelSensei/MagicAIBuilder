/**
 * `pnpm passwords:common`: writes the list of leaked passwords the site carries
 * (`src/lib/auth/leaked-passwords/common-passwords.json`) again.
 *
 * The source is Pwdb-Public, MIT, at a pinned commit and checked by its hash,
 * so the same script always writes the same file. Its author has not changed it
 * since 2020-07. To take another list, change the three constants, run the
 * script and review `common-passwords.test.ts`. No schedule runs it: Pwned
 * Passwords, which is asked first, is kept up to date by its owner.
 *
 * @module scripts/common-passwords
 */
import { createHash } from "node:crypto";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { hasNewPasswordLength } from "../src/lib/auth/password-policy";

const COMMIT = "9b53917431ed5cd57cd6cbec8c3a19cf9a5cd8dd";
/** The million most common, the most common first. */
const SOURCE = `https://raw.githubusercontent.com/ignis-sec/Pwdb-Public/${COMMIT}/wordlists/ignis-1M.txt`;
const SOURCE_SHA256 =
  "e9a88f67aafe65496682dc374559ee714e978bee50314767494c3e37a18c9fc8";

const TARGET = fileURLToPath(
  new URL(
    "../src/lib/auth/leaked-passwords/common-passwords.json",
    import.meta.url
  )
);
/** I-61 requirement 5.3 asks for at least the 10,000 most common. */
const MOST_COMMON = 10_000;
const TIMEOUT_MS = 120_000;

/** Bytes that were not UTF-8, or a control character: a line damaged on its way. */
const DAMAGED = /[\p{Cc}\uFFFD]/u;

/** The most common, and those a new password could be. */
function kept(password: string, rank: number): boolean {
  return (
    password !== "" &&
    !DAMAGED.test(password) &&
    (rank < MOST_COMMON || hasNewPasswordLength(password))
  );
}

async function main(): Promise<void> {
  const response = await fetch(SOURCE, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${SOURCE} answered ${response.status}`);
  const content = Buffer.from(await response.arrayBuffer());
  const sha256 = createHash("sha256").update(content).digest("hex");
  if (sha256 !== SOURCE_SHA256) {
    throw new Error(`Not the expected file: its SHA-256 is ${sha256}`);
  }

  const passwords = content.toString("utf8").split("\n").filter(kept);
  // One string on one line: a new list is then a diff of one line.
  const file = { source: SOURCE, passwords: passwords.join("\n") };
  await writeFile(TARGET, `${JSON.stringify(file, null, 2)}\n`);
  console.log(`${passwords.length} passwords written to ${TARGET}`);
}

void main();
