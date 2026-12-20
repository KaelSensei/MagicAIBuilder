// The weekly Comprehensive Rules check (I-47 requirement 3.6, slice 7). It compares the edition
// Wizards links with the one the app serves and keeps one open issue while they differ.
//
// Usage:
//   node scripts/rules-freshness.mjs                 prints the issue it would open
//   node scripts/rules-freshness.mjs --open-issue    opens or rewrites it, through `gh`
// `.github/workflows/rules-freshness.yml` runs the second form. The check never writes rules text:
// an edition lands by the drop-in checklist of `src/modules/rules-reference/README.md`, in a
// reviewed pull request.
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  editionReport,
  normaliseRulesText,
  rulesCitedInSource,
} from "./comp-rules-diff.mjs";

// Wizards' page for the rules; it links each edition as TXT, PDF and DOCX (read 2026-12-20).
const RULES_PAGE = "https://magic.wizards.com/en/rules";
const DATA_FOLDER = "src/modules/rules-reference/infrastructure/data";
const ISSUE_PREFIX = "Comprehensive Rules: Wizards";
const TIMEOUT_MS = 30_000;

// The file name is Wizards' own, "MagicCompRules 20261106.txt" with a raw space.
const TXT_LINK =
  /https:\/\/media\.wizards\.com\/[\w/-]*CompRules[\w .%-]*\.txt/;
const EFFECTIVE_DATE = /effective as of ([A-Z][a-z]+ \d{1,2}, \d{4})/;

/**
 * @typedef {object} IssueText
 * @property {string} title
 * @property {string} body
 */

/**
 * The issues this check may have opened before.
 *
 * @typedef {object} IssueTracker
 * @property {() => readonly { readonly number: number, readonly title: string }[]} listOpen
 * @property {(issue: IssueText) => void} open
 * @property {(number: number, issue: IssueText) => void} rewrite
 */

/**
 * @typedef {object} FreshnessPorts
 * @property {(url: string) => Promise<string>} fetchText rejects when the site does not answer
 * @property {() => string} servedText the edition the app ships
 * @property {() => readonly string[]} citedRules the rule numbers the code cites
 * @property {IssueTracker} issues
 */

/**
 * The effective date as the edition prints it, "November 6, 2026".
 *
 * @param {string} text an edition
 * @param {string} source named in the error
 * @returns {string}
 */
function effectiveDate(text, source) {
  const date = EFFECTIVE_DATE.exec(text)?.[1];
  if (date === undefined) throw new Error(`${source} states no effective date`);
  return date;
}

/**
 * @param {string} page Wizards' rules page
 * @returns {string} the address of the edition it links
 */
function linkedEditionUrl(page) {
  const link = TXT_LINK.exec(page)?.[0];
  if (link === undefined) {
    throw new Error(`${RULES_PAGE} links no Comprehensive Rules TXT`);
  }
  return new URL(link).href;
}

/**
 * @param {string} linkedDate
 * @param {string} servedDate
 * @returns {string}
 */
function issueTitle(linkedDate, servedDate) {
  return linkedDate === servedDate
    ? `${ISSUE_PREFIX} corrected the edition effective ${servedDate}, the app serves the earlier text`
    : `${ISSUE_PREFIX} links the edition effective ${linkedDate}, the app serves ${servedDate}`;
}

/**
 * @param {string} url the linked edition
 * @param {string} report what it changes
 * @returns {string}
 */
function issueBody(url, report) {
  return [
    `Wizards' [rules page](${RULES_PAGE}) links an edition the app does not serve: <${url}>`,
    "",
    "## What it changes",
    "",
    "```",
    report,
    "```",
    "",
    "## What to do",
    "",
    "Import it with the drop-in checklist of `src/modules/rules-reference/README.md`, in a reviewed pull request, then close this issue. The weekly check (`.github/workflows/rules-freshness.yml`) never changes the rules text itself.",
  ].join("\n");
}

/**
 * Compares the edition Wizards links with the served one, on its text, so that a correction
 * published under the same date counts too. While they differ, one issue is open: the same
 * finding leaves it alone, a later edition rewrites it.
 *
 * @param {FreshnessPorts} ports
 * @returns {Promise<string>} what happened, in one line
 * @throws when the page, its link or the linked file cannot be read: an unread page is not a
 *   current edition
 */
export async function checkRulesFreshness({
  fetchText,
  servedText,
  citedRules,
  issues,
}) {
  const url = linkedEditionUrl(await fetchText(RULES_PAGE));
  const linked = normaliseRulesText(await fetchText(url));
  const linkedDate = effectiveDate(linked, url);
  const served = servedText();
  const servedDate = effectiveDate(served, "The served edition");
  if (linked === served) {
    return `Wizards links the served edition, effective ${servedDate}.`;
  }

  const title = issueTitle(linkedDate, servedDate);
  const known = issues
    .listOpen()
    .find((issue) => issue.title.startsWith(ISSUE_PREFIX));
  if (known?.title === title)
    return `Already open as #${known.number}: ${title}`;

  const issue = {
    title,
    body: issueBody(url, editionReport(served, linked, citedRules())),
  };
  if (known) {
    issues.rewrite(known.number, issue);
    return `Rewrote #${known.number}: ${title}`;
  }
  issues.open(issue);
  return `Opened: ${title}`;
}

/** @param {string} url */
async function fetchText(url) {
  const response = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} answered ${response.status}`);
  return response.text();
}

/** The one edition the app ships (drop-in checklist, step 1). */
function readServedEdition() {
  const editions = readdirSync(DATA_FOLDER).filter((name) =>
    /^MagicCompRules-\d{8}\.txt$/.test(name)
  );
  if (editions.length !== 1) {
    throw new Error(
      `${DATA_FOLDER} holds ${editions.length} editions, not one`
    );
  }
  return readFileSync(join(DATA_FOLDER, editions[0]), "utf8");
}

/**
 * Runs the GitHub CLI without a shell.
 *
 * @param {readonly string[]} args
 * @returns {string} what it printed
 */
function runGh(args) {
  return execFileSync("gh", args, { encoding: "utf8" });
}

/**
 * The issues of this repository, limited to those the GitHub Actions bot wrote: the repository is
 * public, and an issue of the same title by anybody else must not silence the check. `--author`
 * finds them; `gh issue list --app github-actions` finds none (`gh` 2.x, checked 2026-12-20).
 *
 * @param {(args: readonly string[]) => string} gh
 * @returns {IssueTracker}
 */
export function githubIssues(gh) {
  return {
    listOpen: () =>
      JSON.parse(
        gh([
          "issue",
          "list",
          "--state",
          "open",
          "--limit",
          "100",
          "--author",
          "github-actions[bot]",
          "--json",
          "number,title",
        ])
      ),
    open: ({ title, body }) => {
      gh([
        "issue",
        "create",
        "--title",
        title,
        "--body",
        body,
        "--label",
        "follow-up,area:card-data",
      ]);
    },
    rewrite: (number, { title, body }) => {
      gh(["issue", "edit", String(number), "--title", title, "--body", body]);
    },
  };
}

/** @type {IssueTracker} */
const printedIssues = {
  listOpen: () => [],
  open: ({ body }) => console.log(`${body}\n`),
  rewrite: () => {},
};

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  console.log(
    await checkRulesFreshness({
      fetchText,
      servedText: readServedEdition,
      citedRules: rulesCitedInSource,
      issues: process.argv.includes("--open-issue")
        ? githubIssues(runGh)
        : printedIssues,
    })
  );
}
