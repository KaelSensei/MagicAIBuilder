/** What a problem report holds before it leaves the browser (I-52 requirement 2.3). */
import { describe, expect, it } from "vitest";
import {
  composeBugReport,
  MAX_DESCRIPTION_LENGTH,
  newReference,
  REFERENCE_PATTERN,
} from "./bug-report";
import { REMOVED } from "./scrub-free-text";
import { aBugReport } from "./testing/a-bug-report";

const { reference, deckId, context } = aBugReport();
const ATTACHED = { reference, deckId, helpArticle: null, context };

describe("a problem report", () => {
  it("holds the player's words without the secrets in them", () => {
    const report = composeBugReport(
      {
        kind: "bug",
        description: "  I am ana@example.org and it stops.  ",
        expected: "Not to paste Bearer abc123def456",
      },
      ATTACHED
    );

    expect(report).toEqual({
      reference,
      kind: "bug",
      description: `I am ${REMOVED} and it stops.`,
      expected: `Not to paste ${REMOVED}`,
      deckId: null,
      helpArticle: null,
      context,
    });
  });

  it("has no expected result when the player wrote none", () => {
    const report = composeBugReport(
      { kind: "bug", description: "It stops.", expected: "  " },
      ATTACHED
    );

    expect(report.expected).toBeNull();
  });

  it("stays within the longest text even when the marks are longer than the values", () => {
    const description = "a@b.co ".repeat(400).slice(0, MAX_DESCRIPTION_LENGTH);

    const report = composeBugReport(
      { kind: "bug", description, expected: "" },
      ATTACHED
    );

    expect(report.description).toHaveLength(MAX_DESCRIPTION_LENGTH);
  });

  it("draws a reference that is easy to read aloud, and another each time", () => {
    const references = Array.from({ length: 200 }, newReference);

    expect(references.filter((one) => !REFERENCE_PATTERN.test(one))).toEqual(
      []
    );
    expect(references.join("")).not.toMatch(/[01OIL]/);
    expect(new Set(references).size).toBe(references.length);
  });
});
