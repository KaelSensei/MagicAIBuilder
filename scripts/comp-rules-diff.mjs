// The Comprehensive Rules import report (I-47 slice 1). It writes a new edition from Wizards' TXT
// in the form the app ships (UTF-8 without a byte-order mark, LF), then reports what the edition
// moved or reworded and which rule numbers cited in `src/` follow a moved rule.
//
// Usage:
//   node scripts/comp-rules-diff.mjs <old.txt> <wizards-new.txt> [out.txt]
// Wizards' files are listed on https://magic.wizards.com/en/rules (read 2026-12-15). With `out.txt`
// the normalised new edition is written there. The report goes to stdout.
// Run it before renumbering any citation: it reads the citations as numbers of the old edition.
// The update itself is the drop-in checklist of `src/modules/rules-reference/README.md`, in a reviewed pull request.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RULE_NUMBER = String.raw`\d{3}\.\d+[a-z]?`;
const RULE_LINE = new RegExp(String.raw`^(${RULE_NUMBER})\.? (.+)$`, "gm");
const CITATION = new RegExp(
  String.raw`CR ${RULE_NUMBER}(?:(?:, | and | or |, and )${RULE_NUMBER})*`,
  "g"
);

/**
 * Wizards' TXT as the app ships it: no byte-order mark, LF line endings.
 *
 * @param {string} text the file as downloaded
 * @returns {string}
 */
export function normaliseRulesText(text) {
  return text.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
}

/**
 * Each numbered rule's text, by number; the first line wins, as the table of contents comes
 * before the rules only for chapters, never for numbered rules.
 *
 * @param {string} text an edition
 * @returns {Map<string, string>}
 */
function ruleTexts(text) {
  const rules = new Map();
  for (const [, number, body] of normaliseRulesText(text).matchAll(RULE_LINE)) {
    if (!rules.has(number)) rules.set(number, body.trim());
  }
  return rules;
}

/**
 * @typedef {object} EditionDiff
 * @property {Map<string, string>} moved an old number whose exact text now has another number
 * @property {string[]} reworded numbers kept whose text changed and appears nowhere else
 * @property {string[]} added numbers only the new edition has
 * @property {string[]} removed numbers only the old edition has, their text gone too
 */

/**
 * What a new edition changed, rule by rule.
 *
 * @param {string} oldText
 * @param {string} newText
 * @returns {EditionDiff}
 */
export function diffEditions(oldText, newText) {
  const before = ruleTexts(oldText);
  const after = ruleTexts(newText);
  const numberOf = new Map();
  for (const [number, body] of after) {
    if (!numberOf.has(body)) numberOf.set(body, number);
  }
  const moved = new Map();
  const reworded = [];
  const removed = [];
  for (const [number, body] of before) {
    if (after.get(number) === body) continue;
    const now = numberOf.get(body);
    if (now !== undefined) moved.set(number, now);
    else if (after.has(number)) reworded.push(number);
    else removed.push(number);
  }
  const added = [...after.keys()].filter((number) => !before.has(number));
  return { moved, reworded, added, removed };
}

/**
 * Every rule number a text cites as `CR <number>`, lists such as "CR 725.3, 726.3" included.
 *
 * @param {string} text
 * @returns {string[]}
 */
export function citedRules(text) {
  return [...text.matchAll(CITATION)].flatMap(([citation]) =>
    citation.match(new RegExp(RULE_NUMBER, "g"))
  );
}

/**
 * Every rule number `src/` cites, read from the checkout the script runs in.
 *
 * @returns {string[]}
 */
export function rulesCitedInSource() {
  return execFileSync("git", ["grep", "-l", "CR [0-9]", "--", "src"], {
    encoding: "utf8",
  })
    .split("\n")
    .filter(Boolean)
    .flatMap((file) => citedRules(readFileSync(file, "utf8")));
}

/**
 * The import report: how much an edition changed, and which cited rules it moved, reworded or
 * removed. It holds rule numbers only, never rules text.
 *
 * @param {string} oldText
 * @param {string} newText
 * @param {readonly string[]} citedNumbers numbers of the old edition
 * @returns {string}
 */
export function editionReport(oldText, newText, citedNumbers) {
  const diff = diffEditions(oldText, newText);
  const cited = new Set(citedNumbers);
  return [
    `Moved: ${diff.moved.size} · reworded: ${diff.reworded.length} · added: ${diff.added.length} · removed: ${diff.removed.length}`,
    "",
    "Cited in src/ and moved (old -> new):",
    ...[...diff.moved]
      .filter(([old]) => cited.has(old))
      .map(([old, now]) => `  ${old} -> ${now}`),
    "",
    "Cited in src/ and reworded or removed (read each citation again):",
    ...[...diff.reworded, ...diff.removed]
      .filter((number) => cited.has(number))
      .map((n) => `  ${n}`),
  ].join("\n");
}

function report(oldPath, newPath, outPath) {
  const newText = normaliseRulesText(readFileSync(newPath, "utf8"));
  if (outPath) writeFileSync(outPath, newText);
  console.log(
    editionReport(readFileSync(oldPath, "utf8"), newText, rulesCitedInSource())
  );
}

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const [oldPath, newPath, outPath] = process.argv.slice(2);
  if (!oldPath || !newPath) {
    console.error(
      "Usage: node scripts/comp-rules-diff.mjs <old.txt> <new.txt> [out.txt]"
    );
    process.exit(1);
  }
  report(oldPath, newPath, outPath);
}
