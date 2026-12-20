// @vitest-environment node
/**
 * The weekly Comprehensive Rules check (I-47 requirement 3.6): the edition Wizards links against
 * the edition the app serves, and the one issue that says they differ. Wizards' site and GitHub
 * are replaced by in-memory fakes.
 */
import { describe, expect, it } from "vitest";
import { checkRulesFreshness, githubIssues } from "./rules-freshness.mjs";

const RULES_PAGE = "https://magic.wizards.com/en/rules";
const NOVEMBER_URL =
  "https://media.wizards.com/2026/downloads/MagicCompRules%2020261106.txt";
const JANUARY_URL =
  "https://media.wizards.com/2027/downloads/MagicCompRules%2020270122.txt";

const NOVEMBER = [
  "Magic: The Gathering Comprehensive Rules",
  "",
  "These rules are effective as of November 6, 2026.",
  "",
  "726.1. The monarch is a designation a player can have.",
  "903.8. A player may cast a commander they own from the command zone.",
  "",
].join("\n");

const JANUARY = [
  "Magic: The Gathering Comprehensive Rules",
  "",
  "These rules are effective as of January 22, 2027.",
  "",
  "726.1. Some cards end the turn.",
  "727.1. The monarch is a designation a player can have.",
  "903.8. A player may cast a commander they own from the command zone. It costs more.",
  "",
].join("\n");

const NEW_EDITION_TITLE =
  "Comprehensive Rules: Wizards links the edition effective January 22, 2027, the app serves November 6, 2026";

/** Wizards' page as it links an edition: the order of the files and the raw space are theirs. */
function pageLinking(url: string): string {
  const file = decodeURI(url);
  return ["docx", "pdf", "txt"]
    .map((type) => `<a href="${file.replace(/txt$/, type)}">${type}</a>`)
    .join(" ");
}

interface Issue {
  readonly number: number;
  readonly title: string;
  readonly body: string;
}

/** A check that serves the November edition, against the web pages and the open issues given. */
function setUp({
  web,
  openIssues = [],
}: {
  readonly web: Readonly<Record<string, string>>;
  readonly openIssues?: readonly Issue[];
}) {
  const issues = new Map(openIssues.map((issue) => [issue.number, issue]));
  const check = () =>
    checkRulesFreshness({
      fetchText: async (url: string) => {
        const text = web[url];
        if (text === undefined) throw new Error(`${url} answered 404`);
        return text;
      },
      servedText: () => NOVEMBER,
      citedRules: () => ["726.1", "903.8"],
      issues: {
        listOpen: () => [...issues.values()],
        open: ({ title, body }: Omit<Issue, "number">) => {
          const number = issues.size + 1;
          issues.set(number, { number, title, body });
        },
        rewrite: (number: number, { title, body }: Omit<Issue, "number">) => {
          issues.set(number, { number, title, body });
        },
      },
    });
  return { check, issues: () => [...issues.values()] };
}

describe("checkRulesFreshness", () => {
  it("opens nothing while Wizards links the served edition, byte-order mark and CRLF aside", async () => {
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(NOVEMBER_URL),
        [NOVEMBER_URL]: `\uFEFF${NOVEMBER.replaceAll("\n", "\r\n")}`,
      },
    });

    await expect(check()).resolves.toBe(
      "Wizards links the served edition, effective November 6, 2026."
    );
    expect(issues()).toEqual([]);
  });

  it("opens one issue for a new edition: both dates, its link, and the cited rules it touches", async () => {
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(JANUARY_URL),
        [JANUARY_URL]: JANUARY,
      },
    });

    await expect(check()).resolves.toBe(`Opened: ${NEW_EDITION_TITLE}`);

    expect(issues()).toHaveLength(1);
    const [issue] = issues();
    expect(issue?.title).toBe(NEW_EDITION_TITLE);
    expect(issue?.body).toContain(JANUARY_URL);
    expect(issue?.body).toContain("726.1 -> 727.1");
    expect(issue?.body).toContain("  903.8");
    expect(issue?.body).toContain("src/modules/rules-reference/README.md");
  });

  it("never copies the rules text into the issue", async () => {
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(JANUARY_URL),
        [JANUARY_URL]: JANUARY,
      },
    });

    await check();

    const body = issues()[0]?.body ?? "";
    const rulesText = [...NOVEMBER.split("\n"), ...JANUARY.split("\n")]
      .map((line) => line.replace(/^[\d.]+ /, ""))
      .filter((line) => line.length > 0 && !line.startsWith("These rules"));
    expect(rulesText.filter((line) => body.includes(line))).toEqual([]);
  });

  it("leaves the open issue alone when it already names the linked edition", async () => {
    const known = { number: 7, title: NEW_EDITION_TITLE, body: "In progress." };
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(JANUARY_URL),
        [JANUARY_URL]: JANUARY,
      },
      openIssues: [known],
    });

    await expect(check()).resolves.toBe(
      `Already open as #7: ${NEW_EDITION_TITLE}`
    );
    expect(issues()).toEqual([known]);
  });

  it("rewrites the open issue when a later edition replaced the one it names", async () => {
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(JANUARY_URL),
        [JANUARY_URL]: JANUARY,
      },
      openIssues: [
        {
          number: 7,
          title:
            "Comprehensive Rules: Wizards links the edition effective December 4, 2026, the app serves November 6, 2026",
          body: "The December edition.",
        },
      ],
    });

    await expect(check()).resolves.toBe(`Rewrote #7: ${NEW_EDITION_TITLE}`);
    expect(issues()).toHaveLength(1);
    expect(issues()[0]).toMatchObject({ number: 7, title: NEW_EDITION_TITLE });
    expect(issues()[0]?.body).toContain(JANUARY_URL);
  });

  it("does not touch an open issue about something else", async () => {
    const other = { number: 3, title: "Playwright failed", body: "Logs." };
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(JANUARY_URL),
        [JANUARY_URL]: JANUARY,
      },
      openIssues: [other],
    });

    await check();

    expect(issues()).toHaveLength(2);
    expect(issues()[0]).toEqual(other);
  });

  it("says so when Wizards corrected the served edition without changing its date", async () => {
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(NOVEMBER_URL),
        [NOVEMBER_URL]: NOVEMBER.replace("they own", "that player owns"),
      },
    });

    await check();

    expect(issues().map(({ title }) => title)).toEqual([
      "Comprehensive Rules: Wizards corrected the edition effective November 6, 2026, the app serves the earlier text",
    ]);
  });

  it("fails when the rules page no longer links a TXT, rather than reporting the rules as current", async () => {
    const { check, issues } = setUp({
      web: { [RULES_PAGE]: "<html>Rules are moving</html>" },
    });

    await expect(check()).rejects.toThrow(
      `${RULES_PAGE} links no Comprehensive Rules TXT`
    );
    expect(issues()).toEqual([]);
  });

  it("fails when the linked file is not a rules text", async () => {
    const { check, issues } = setUp({
      web: {
        [RULES_PAGE]: pageLinking(JANUARY_URL),
        [JANUARY_URL]: "<html>Service unavailable</html>",
      },
    });

    await expect(check()).rejects.toThrow(
      `${JANUARY_URL} states no effective date`
    );
    expect(issues()).toEqual([]);
  });

  it("fails when Wizards' site does not answer", async () => {
    const { check } = setUp({ web: {} });

    await expect(check()).rejects.toThrow(`${RULES_PAGE} answered 404`);
  });
});

describe("githubIssues", () => {
  /** `gh` as the tracker calls it: the arguments it got, and the answer it gives. */
  function ghAnswering(answer: string) {
    const calls: (readonly string[])[] = [];
    const gh = (args: readonly string[]) => {
      calls.push(args);
      return answer;
    };
    return { calls, tracker: githubIssues(gh) };
  }

  // Read 2026-12-20 against home-assistant/core: `--app github-actions` finds none of the issues
  // GitHub Actions opened there, this author finds them.
  it("looks only at the open issues the GitHub Actions bot wrote", () => {
    const { calls, tracker } = ghAnswering(
      `[{"number":7,"title":"${NEW_EDITION_TITLE}"}]`
    );

    expect(tracker.listOpen()).toEqual([
      { number: 7, title: NEW_EDITION_TITLE },
    ]);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toEqual(
      expect.arrayContaining(["--author", "github-actions[bot]"])
    );
    expect(calls[0]).toEqual(expect.arrayContaining(["--state", "open"]));
  });

  it("opens an issue with the title and the body it was given", () => {
    const { calls, tracker } = ghAnswering("");

    tracker.open({ title: "A title", body: "A body" });

    expect(calls[0]?.slice(0, 6)).toEqual([
      "issue",
      "create",
      "--title",
      "A title",
      "--body",
      "A body",
    ]);
  });

  it("rewrites the issue it was given, by number", () => {
    const { calls, tracker } = ghAnswering("");

    tracker.rewrite(7, { title: "A title", body: "A body" });

    expect(calls).toEqual([
      ["issue", "edit", "7", "--title", "A title", "--body", "A body"],
    ]);
  });
});
