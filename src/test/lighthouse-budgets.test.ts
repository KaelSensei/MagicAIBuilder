// @vitest-environment node
/**
 * I-71 slice 6 (docs/product/specs/i71-speed-uptime-and-recovery.md, 2.4):
 * the Lighthouse job judges each audited URL by its median run, and fails a
 * URL whose median run paints its largest content after 2,500 ms or shifts its
 * layout by more than 0.1.
 *
 * The test reads `lighthouserc.yml` with LHCI's own loader and runs LHCI's own
 * assertion engine over made-up runs, so it checks what `lhci assert` will
 * decide, not the shape of the YAML. Both live in `@lhci/utils`, a dependency
 * of `@lhci/cli`; it is resolved from there rather than added to package.json,
 * as `scripts/refactor/migration-guard-rule.test.ts` does for the TypeScript
 * parser.
 */
import { createRequire } from "node:module";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { AUDITED_FIXTURE, seededFixtureOf } from "./performance-fixture";

/** The repository root, two levels above this file (`src/test/`). */
const REPO_ROOT = join(__dirname, "..", "..");

const requireHere = createRequire(import.meta.url);
const requireFromLhci = createRequire(
  requireHere.resolve("@lhci/cli/package.json")
);

/** One function exported by an `@lhci/utils` module, callable on unknowns. */
function lhciFunction(
  modulePath: string,
  name: string
): (...args: readonly unknown[]) => unknown {
  const loaded: unknown = requireFromLhci(modulePath);
  const fn: unknown =
    typeof loaded === "object" && loaded !== null
      ? Reflect.get(loaded, name)
      : undefined;
  if (typeof fn !== "function")
    throw new Error(`${modulePath} exports no function ${name}`);
  return (...args) => Reflect.apply(fn, undefined, args);
}

/** The options `lhci assert` gets from the rc file: its sections merged. */
const loadAndParseRcFile = lhciFunction(
  "@lhci/utils/src/lighthouserc.js",
  "loadAndParseRcFile"
);
const getAllAssertionResults = lhciFunction(
  "@lhci/utils/src/assertions.js",
  "getAllAssertionResults"
);

const OPTIONS: unknown = loadAndParseRcFile(
  join(REPO_ROOT, "lighthouserc.yml")
);

/** The URLs `lighthouserc.yml` audits. */
function auditedUrls(options: unknown): readonly string[] {
  const urls: unknown =
    typeof options === "object" && options !== null
      ? Reflect.get(options, "url")
      : undefined;
  if (!Array.isArray(urls) || !urls.every((url) => typeof url === "string"))
    throw new Error("lighthouserc.yml lists no URL to audit");
  return urls.filter((url): url is string => typeof url === "string");
}

const AUDITED_URLS = auditedUrls(OPTIONS);

/** The figures of one Lighthouse run that the assertions or LHCI read. */
interface Run {
  readonly url: string;
  /** Category scores, 0 to 1. */
  readonly performance: number;
  readonly accessibility: number;
  /** Largest Contentful Paint, in milliseconds. */
  readonly lcp: number;
  /** Cumulative Layout Shift, unitless. */
  readonly cls: number;
  /**
   * First Contentful Paint and Time to Interactive, in milliseconds: LHCI
   * takes a URL's median run to be the one closest to the median of both.
   */
  readonly fcp: number;
  readonly tti: number;
}

/** A run of `url` that passes every assertion, with `figures` changed. */
function run(url: string, figures: Partial<Omit<Run, "url">> = {}): Run {
  return {
    url,
    performance: 1,
    accessibility: 1,
    lcp: 400,
    cls: 0,
    fcp: 400,
    tti: 1_000,
    ...figures,
  };
}

/** The part of a Lighthouse result (LHR) that LHCI's assertions read. */
function lighthouseResultOf(r: Run): unknown {
  return {
    requestedUrl: r.url,
    finalUrl: r.url,
    categories: {
      performance: { score: r.performance },
      accessibility: { score: r.accessibility },
      "best-practices": { score: 1 },
      seo: { score: 1 },
    },
    audits: {
      "largest-contentful-paint": { score: 1, numericValue: r.lcp },
      "cumulative-layout-shift": { score: 1, numericValue: r.cls },
      "first-contentful-paint": { score: 1, numericValue: r.fcp },
      interactive: { score: 1, numericValue: r.tti },
    },
  };
}

interface Failure {
  readonly url: string;
  readonly auditId: string;
  readonly auditProperty?: string;
  readonly actual: number;
  /** `error` fails the job; `warn` only prints. */
  readonly level: string;
}

function isFailure(value: unknown): value is Failure {
  return (
    typeof value === "object" &&
    value !== null &&
    "url" in value &&
    typeof value.url === "string" &&
    "auditId" in value &&
    typeof value.auditId === "string" &&
    "actual" in value &&
    typeof value.actual === "number" &&
    "level" in value &&
    typeof value.level === "string"
  );
}

/**
 * What `lhci assert` reports for these runs under `lighthouserc.yml`, one
 * line per assertion missed at this level: the URL's path, the audit and the
 * value judged. The level `error`, the default, is what fails the job.
 */
function failuresOf(
  runs: readonly Run[],
  level: "error" | "warn" = "error"
): readonly string[] {
  const results: unknown = getAllAssertionResults(
    OPTIONS,
    runs.map(lighthouseResultOf)
  );
  if (!Array.isArray(results) || !results.every(isFailure))
    throw new Error("LHCI returned something other than assertion results");
  return results
    .filter(isFailure)
    .filter((result) => result.level === level)
    .map(
      ({ url, auditId, auditProperty, actual }) =>
        `${new URL(url).pathname} ${auditId}${auditProperty === undefined ? "" : `:${auditProperty}`} ${actual}`
    );
}

/**
 * characterization: the nine runs the Lighthouse job measured on 2026-12-10
 * (run 48500594970, desktop preset, three per URL), rounded to the
 * millisecond. On `/`, one run scored 0.87 on performance.
 */
const MEASURED_ON_2026_12_10: readonly Run[] = [
  run("http://localhost:3000/", {
    performance: 0.87,
    lcp: 384,
    fcp: 384,
    tti: 1_356,
  }),
  run("http://localhost:3000/", { lcp: 377, fcp: 377, tti: 1_066 }),
  run("http://localhost:3000/", { lcp: 381, fcp: 381, tti: 1_066 }),
  run("http://localhost:3000/fr", { lcp: 376, fcp: 376, tti: 1_029 }),
  run("http://localhost:3000/fr", { lcp: 378, fcp: 378, tti: 378 }),
  run("http://localhost:3000/fr", { lcp: 379, fcp: 379, tti: 1_065 }),
  run("http://localhost:3000/auth/signin", {
    performance: 0.99,
    accessibility: 0.98,
    lcp: 1_016,
    fcp: 377,
    tti: 1_030,
  }),
  run("http://localhost:3000/auth/signin", {
    accessibility: 0.98,
    lcp: 374,
    fcp: 374,
    tti: 1_009,
  }),
  run("http://localhost:3000/auth/signin", {
    accessibility: 0.98,
    lcp: 375,
    fcp: 375,
    tti: 1_012,
  }),
];

describe("lighthouserc.yml — what the Lighthouse job fails", () => {
  it("characterization: passes the runs it measured on 2026-12-10", () => {
    expect(failuresOf(MEASURED_ON_2026_12_10)).toEqual([]);
  });

  it("audits the seeded deck and the listing of its commander", () => {
    const { featuredDeckId, commanderSlug } = seededFixtureOf(AUDITED_FIXTURE);

    expect(AUDITED_URLS).toEqual(
      expect.arrayContaining([
        `http://localhost:3000/deck/${featuredDeckId}`,
        `http://localhost:3000/commanders/${commanderSlug}/decks`,
      ])
    );
  });

  it("judges each URL by its median run, not its best run", () => {
    const [url = ""] = AUDITED_URLS;
    const runs = [
      run(url, { performance: 1, fcp: 300, tti: 900 }),
      run(url, { performance: 0.85, fcp: 400, tti: 1_000 }),
      run(url, { performance: 0.8, fcp: 500, tti: 1_100 }),
    ];

    expect(failuresOf(runs)).toEqual(["/ categories:performance 0.85"]);
  });

  it("fails every audited URL whose median run paints its largest content after 2,500 ms", () => {
    const runs = AUDITED_URLS.flatMap((url) => [
      run(url, { lcp: 2_400, fcp: 300, tti: 900 }),
      run(url, { lcp: 2_501, fcp: 400, tti: 1_000 }),
      run(url, { lcp: 2_600, fcp: 500, tti: 1_100 }),
    ]);

    expect(failuresOf(runs)).toEqual(
      AUDITED_URLS.map(
        (url) => `${new URL(url).pathname} largest-contentful-paint 2501`
      )
    );
  });

  it("fails every audited URL whose median run shifts its layout by more than 0.1", () => {
    const runs = AUDITED_URLS.flatMap((url) => [
      run(url, { cls: 0, fcp: 300, tti: 900 }),
      run(url, { cls: 0.11, fcp: 400, tti: 1_000 }),
      run(url, { cls: 0.2, fcp: 500, tti: 1_100 }),
    ]);

    expect(failuresOf(runs)).toEqual(
      AUDITED_URLS.map(
        (url) => `${new URL(url).pathname} cumulative-layout-shift 0.11`
      )
    );
  });

  it("warns, without failing, when a seeded page scores low", () => {
    const seeded = AUDITED_URLS.filter((url) =>
      /\/(deck|commanders)\//.test(url)
    );
    const runs = seeded.map((url) => run(url, { performance: 0.5 }));

    expect(failuresOf(runs)).toEqual([]);
    expect(failuresOf(runs, "warn")).toEqual([
      "/deck/audit-deck-1 categories:performance 0.5",
      "/commanders/atraxa-praetors-voice/decks categories:performance 0.5",
    ]);
  });

  it("pin: passes a URL whose median run sits exactly on both limits", () => {
    const runs = AUDITED_URLS.map((url) => run(url, { lcp: 2_500, cls: 0.1 }));

    expect(failuresOf(runs)).toEqual([]);
  });
});
