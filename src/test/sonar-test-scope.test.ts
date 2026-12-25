// @vitest-environment node
/**
 * Pins how SonarCloud splits `src/` into production code and test code
 * (`sonar-project.properties`, read by the `SonarCloud` job of
 * `.github/workflows/sonar.yml`). Production rules must not run on the
 * test-support folders, which are `src/test/` and every `testing/` and
 * `fixtures/` folder. These folders hold fakes, contract suites, helpers and
 * recorded data, and only tests import them. While Sonar treated them as
 * production code, it raised S2871 in a contract suite (#2015) and S1523 in
 * the offline worker's test harness (#2019).
 *
 * The test reads Sonar's wildcards with its own small matcher, pinned at the
 * end of the file. The move codemod has a similar reader
 * (`scripts/refactor/path-patterns.ts`), but the parent-relative import ban
 * of `eslint.config.mjs` keeps `src/` from importing `scripts/`.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/** The repository root, two levels above this file (`src/test/`). */
const REPO_ROOT = join(__dirname, "..", "..");

/** A test file by its name: Vitest's `*.test.ts(x)`, or a `*.spec.ts`. */
const TEST_FILE_NAME = /\.(test\.tsx?|spec\.ts)$/;

/** The folder names that hold test support anywhere under `src/`. */
const TEST_SUPPORT_FOLDERS: ReadonlySet<string> = new Set([
  "testing",
  "fixtures",
]);

/**
 * Sonar's wildcards as regular-expression sources. `**` spans folders, `*`
 * and `?` stay within one, and a trailing `/**` takes everything under the
 * folder. https://docs.sonarsource.com/sonarqube-cloud/appendices/defining-matching-patterns
 * (read on 2026-12-02).
 */
const WILDCARDS: ReadonlyMap<string, string> = new Map([
  ["**/", "(?:.*/)?"],
  ["/**", "/.*"],
  ["**", ".*"],
  ["*", "[^/]*"],
  ["?", "[^/]"],
]);

/** The wildcards in a pattern, longest first; `/**` only where the pattern ends. */
const WILDCARD_TOKENS = /(\*\*\/|\/\*\*$|\*\*|\*|\?)/;

/** The characters that a regular expression reads as syntax. */
const REGEXP_SYNTAX = /[.*+?^${}()|[\]\\]/g;

/** True when the Sonar wildcard `pattern` selects `path`, a POSIX path from the repository root. */
function matchesWildcard(pattern: string, path: string): boolean {
  const source = pattern
    .split(WILDCARD_TOKENS)
    .map(
      (part) =>
        WILDCARDS.get(part) ?? part.replaceAll(REGEXP_SYNTAX, String.raw`\$&`)
    )
    .join("");
  return new RegExp(`^${source}$`).test(path);
}

/** True when `path` is `folder` or lies under it, the way `sonar.sources` names a folder. */
function isAtOrUnder(folder: string, path: string): boolean {
  return path === folder || path.startsWith(`${folder}/`);
}

/**
 * The properties of `sonar-project.properties`. The file writes one
 * `key=value` per line, and a line that starts with `#` is a comment.
 *
 * @throws Error on a line this reader cannot take as one `key=value`: one
 *   without `=`, or one that continues on the next line with a trailing `\`,
 *   which Java properties allow. The test would otherwise read a wrong value
 *   and could pass for the wrong reason.
 */
function readSonarProperties(): ReadonlyMap<string, string> {
  const text = readFileSync(
    join(REPO_ROOT, "sonar-project.properties"),
    "utf8"
  );
  const entries = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("#"))
    .map((line): [string, string] => {
      const separator = line.indexOf("=");
      if (separator < 1 || line.endsWith("\\")) {
        throw new Error(
          `sonar-project.properties: cannot read "${line}" as one key=value line`
        );
      }
      return [line.slice(0, separator), line.slice(separator + 1)];
    });
  return new Map(entries);
}

const PROPERTIES = readSonarProperties();

/** The value of a property. Throws when the file lacks it. */
function valueOf(key: string): string {
  const value = PROPERTIES.get(key);
  if (value === undefined) {
    throw new Error(`sonar-project.properties has no ${key}`);
  }
  return value;
}

/** The comma-separated items of a property. */
function itemsOf(key: string): readonly string[] {
  return valueOf(key)
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item !== "");
}

/** True when one of `patterns` selects `path`. */
function anyMatches(patterns: readonly string[], path: string): boolean {
  return patterns.some((pattern) => matchesWildcard(pattern, path));
}

/** True when a `sonar.exclusions` pattern names `path`. */
function isListedAsExcluded(path: string): boolean {
  return anyMatches(itemsOf("sonar.exclusions"), path);
}

/**
 * True when Sonar indexes `path` as production code: under `sonar.sources`,
 * and neither excluded nor included as a test. The scanner adds the test
 * inclusions to the source exclusions.
 * https://docs.sonarsource.com/sonarqube-cloud/managing-your-projects/project-analysis/setting-analysis-scope/excluding-files-based-on-patterns
 * (read on 2026-12-02).
 */
function isProductionCode(path: string): boolean {
  return (
    itemsOf("sonar.sources").some((folder) => isAtOrUnder(folder, path)) &&
    !isListedAsExcluded(path) &&
    !anyMatches(itemsOf("sonar.test.inclusions"), path)
  );
}

/** True when Sonar indexes `path` as test code: under `sonar.tests` and included. */
function isTestCode(path: string): boolean {
  return (
    itemsOf("sonar.tests").some((folder) => isAtOrUnder(folder, path)) &&
    anyMatches(itemsOf("sonar.test.inclusions"), path)
  );
}

/** One criterion of a `sonar.issue.*.multicriteria` property: a rule and the files one pattern selects. */
interface RuleCriterion {
  readonly ruleKey: string;
  readonly resourceKey: string;
}

/**
 * The criteria of `sonar.issue.ignore.multicriteria` (issues lifted) or
 * `sonar.issue.enforce.multicriteria` (rules held to some files). A property
 * the file lacks has no criteria.
 */
function criteriaOf(kind: "ignore" | "enforce"): readonly RuleCriterion[] {
  const property = `sonar.issue.${kind}.multicriteria`;
  if (!PROPERTIES.has(property)) return [];
  return itemsOf(property).map((id) => ({
    ruleKey: valueOf(`${property}.${id}.ruleKey`),
    resourceKey: valueOf(`${property}.${id}.resourceKey`),
  }));
}

const IGNORE_CRITERIA = criteriaOf("ignore");
const ENFORCE_CRITERIA = criteriaOf("enforce");

/** True when a `sonar.issue.ignore.multicriteria` criterion lifts `ruleKey` on `path`. */
function isLifted(ruleKey: string, path: string): boolean {
  return IGNORE_CRITERIA.some(
    (criterion) =>
      criterion.ruleKey === ruleKey &&
      matchesWildcard(criterion.resourceKey, path)
  );
}

/**
 * True when `ruleKey` may raise an issue on `path`. A rule that no
 * `sonar.issue.enforce.multicriteria` criterion names applies to every file;
 * a rule that some criteria name applies only to the files they select.
 */
function isInRuleScope(ruleKey: string, path: string): boolean {
  const criteria = ENFORCE_CRITERIA.filter(
    (criterion) => criterion.ruleKey === ruleKey
  );
  return (
    criteria.length === 0 ||
    criteria.some((criterion) => matchesWildcard(criterion.resourceKey, path))
  );
}

/** Every file under the top-level `folder`, as a POSIX path from the repository root. */
function filesUnder(folder: string): readonly string[] {
  return readdirSync(join(REPO_ROOT, folder), {
    recursive: true,
    withFileTypes: true,
  })
    .filter((entry) => entry.isFile())
    .map((entry) =>
      relative(REPO_ROOT, join(entry.parentPath, entry.name))
        .split(sep)
        .join("/")
    );
}

/**
 * True for a file of the test-support folders, told by its folders rather
 * than by the Sonar patterns under test.
 */
function isTestSupport(path: string): boolean {
  const folders = path.split("/").slice(0, -1);
  return (
    path.startsWith("src/test/") ||
    folders.some((folder) => TEST_SUPPORT_FOLDERS.has(folder))
  );
}

const SRC_FILES = filesUnder("src");
const TEST_SUPPORT_FILES = SRC_FILES.filter(isTestSupport);
const PRODUCTION_FILES = SRC_FILES.filter(
  (path) => !isTestSupport(path) && !TEST_FILE_NAME.test(path)
);
/** The Vitest test files under `src/` and the Playwright specs under `e2e/`. */
const NAMED_TEST_FILES = [...SRC_FILES, ...filesUnder("e2e")].filter((path) =>
  TEST_FILE_NAME.test(path)
);

/** Sonar's "Test files should contain at least one test case" (BLOCKER, scope TEST). */
const EMPTY_TEST_FILE_RULE = "typescript:S2187";

describe("SonarCloud's split of src/ into production and test code", () => {
  it("finds files of every kind, so the checks below are not vacuous", () => {
    expect([
      TEST_SUPPORT_FILES.length > 0,
      PRODUCTION_FILES.length > 0,
      NAMED_TEST_FILES.length > 0,
    ]).toEqual([true, true, true]);
  });

  it("analyses every file of src/test/, testing/ and fixtures/ folders as test code", () => {
    const notTestCode = TEST_SUPPORT_FILES.filter((path) => !isTestCode(path));

    expect(notTestCode).toEqual([]);
  });

  it("lists every file of src/test/, testing/ and fixtures/ folders in sonar.exclusions, as it lists the test files", () => {
    const notListed = TEST_SUPPORT_FILES.filter(
      (path) => !isListedAsExcluded(path)
    );

    expect(notListed).toEqual([]);
  });

  it("still analyses every other file under src/, test files aside, as production code only", () => {
    const misfiled = PRODUCTION_FILES.filter(
      (path) => !isProductionCode(path) || isTestCode(path)
    );

    expect(misfiled).toEqual([]);
  });

  // Both rules run on test code only, so the test-support folders meet them once they are
  // test code. The properties file says why each one is lifted on tests.
  it.each([
    ["typescript:S5976", "parameterize similar tests"],
    ["typescript:S8980", "no act() around Testing Library calls"],
  ])(
    "lifts %s (%s) on the files of src/test/, testing/ and fixtures/ folders, as on test files",
    (ruleKey) => {
      const stillRaised = TEST_SUPPORT_FILES.filter(
        (path) => !isLifted(ruleKey, path)
      );

      expect(stillRaised).toEqual([]);
    }
  );

  // S2187 reports every test file that registers no test case. A fake, a builder or a
  // fixture registers none by design, so the rule is held to the files named as tests.
  it("holds S2187 (a test file must hold a test case) to files named as tests, so test support raises none", () => {
    const supportInScope = TEST_SUPPORT_FILES.filter(
      (path) =>
        !TEST_FILE_NAME.test(path) && isInRuleScope(EMPTY_TEST_FILE_RULE, path)
    );

    expect(supportInScope).toEqual([]);
  });

  it("still holds S2187 to every test file under src/ and every Playwright spec under e2e/", () => {
    const testFilesOutOfScope = NAMED_TEST_FILES.filter(
      (path) => !isInRuleScope(EMPTY_TEST_FILE_RULE, path)
    );

    expect(testFilesOutOfScope).toEqual([]);
  });
});

// Each reason is beside the rule's key in the properties file.
describe("the findings lifted by file", () => {
  it.each([
    ["typescript:S6845", ["src/components/deck/DeckTableView.tsx"]],
    ["css:S8767", ["src/styles/globals.css"]],
    ["css:S8776", ["src/styles/globals.css"]],
  ])("lifts %s on %j and on no other shipped file", (ruleKey, files) => {
    expect(PRODUCTION_FILES.filter((path) => isLifted(ruleKey, path))).toEqual(
      files
    );
  });

  it("lifts S2187 on the two phone specs whose tests phone-gate.ts defines, and on no other", () => {
    const lifted = NAMED_TEST_FILES.filter((path) =>
      isLifted(EMPTY_TEST_FILE_RULE, path)
    );

    expect([...lifted].sort()).toEqual([
      "e2e/phone/pages.authed.spec.ts",
      "e2e/phone/pages.spec.ts",
    ]);
    for (const path of lifted) {
      expect(readFileSync(join(REPO_ROOT, path), "utf8")).toMatch(
        /^definePhoneGateTests\(/m
      );
    }
  });
});

describe("Sonar wildcards, as this test reads them", () => {
  it.each([
    ["**/*.test.ts", "src/lib/deck/store.test.ts"],
    ["**/*.test.ts", "store.test.ts"],
    ["**/*.test.*", "src/components/deck/Row.test.tsx"],
    ["src/test/**", "src/test/builders/deck.ts"],
    [
      "src/**/testing/**",
      "src/lib/scryfall/testing/platform-reader-contract.ts",
    ],
    ["src/**/testing/**", "src/testing/fake.ts"],
    ["src/**/fixtures/**", "src/lib/import/fixtures/decklists/printings.txt"],
    ["src/**", "src/lib/deck/store.ts"],
  ])("reads %s as selecting %s", (pattern, path) => {
    expect(matchesWildcard(pattern, path)).toBe(true);
  });

  it.each([
    ["**/*.test.ts", "src/lib/deck/store.test.tsx"],
    ["**/*.test.ts", "src/lib/deck/store-test-ts"],
    ["src/test/**", "src/tests/helper.ts"],
    ["src/**/testing/**", "src/lib/deck/testing-kit.ts"],
    ["src/**/testing/**", "e2e/testing/fake.ts"],
    ["src/**/fixtures/**", "src/lib/import/fixtures.ts"],
    ["src/**", "e2e/deck.spec.ts"],
  ])("reads %s as leaving out %s", (pattern, path) => {
    expect(matchesWildcard(pattern, path)).toBe(false);
  });
});
