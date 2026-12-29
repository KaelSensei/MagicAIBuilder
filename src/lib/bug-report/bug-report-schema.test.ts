/** The server's check of a report: the allowlist, and nothing beside it (I-52 requirement 3.1). */
import { describe, expect, it } from "vitest";
import { bugReportSchema } from "./bug-report-schema";
import { aBugReport } from "./testing/a-bug-report";

const accepts = (value: unknown) => bugReportSchema.safeParse(value).success;

describe("the body of a problem report", () => {
  it("is taken as the form sends it", () => {
    expect(bugReportSchema.parse(aBugReport())).toEqual(aBugReport());
  });

  it.each(["email", "ip", "userAgent", "username", "deckName"])(
    "is refused with %s, beside the texts or in the context",
    (key) => {
      const report = aBugReport();

      expect(accepts({ ...report, [key]: "x" })).toBe(false);
      expect(
        accepts({ ...report, context: { ...report.context, [key]: "x" } })
      ).toBe(false);
    }
  );

  it.each(Object.keys(aBugReport().context))(
    "is refused without %s in its context",
    (key) => {
      const report = aBugReport();
      const context = Object.fromEntries(
        Object.entries(report.context).filter(([name]) => name !== key)
      );

      expect(accepts({ ...report, context })).toBe(false);
    }
  );

  it("names a help article of the site, on an article's page", () => {
    const read = { page: "/help/[slug]" } as const;

    expect(accepts(aBugReport({ helpArticle: "import-a-deck" }, read))).toBe(
      true
    );
    expect(accepts({ ...aBugReport({}, read), helpArticle: "ada" })).toBe(
      false
    );
    expect(accepts(aBugReport({ helpArticle: "import-a-deck" }))).toBe(false);
  });

  it("is still taken from a form opened before reports named an article", () => {
    const { helpArticle: _unknown, ...older } = aBugReport();

    expect(bugReportSchema.parse(older)).toEqual(aBugReport());
  });

  it.each([
    ["a raw address", { page: "/share/a1b2c3" }],
    ["a page with its query", { page: "/collection?owner=ada" }],
    ["an unknown language", { locale: "xx" }],
    ["a whole browser signature", { browser: "Mozilla/5.0" }],
    ["a width in pixels", { viewport: 1280 }],
    ["an error code that is free text", { errorDigest: "ana@example.org" }],
    ["an error record that is free text", { errorEventId: "my own words" }],
    ["a build that is free text", { build: "ana@example.org" }],
  ])("is refused with %s", (_what, fact) => {
    const report = aBugReport();

    expect(
      accepts({ ...report, context: { ...report.context, ...fact } })
    ).toBe(false);
  });
});
