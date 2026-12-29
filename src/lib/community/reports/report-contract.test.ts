import { describe, expect, it } from "vitest";
import {
  isReportQueueResponse,
  isReportReason,
  isReportReceipt,
  REPORT_REASONS,
  reportCategoryOf,
  reportReferenceOf,
  RULES_REASONS,
} from "./report-contract";

describe("the reasons", () => {
  it("sets what is against the law apart from what breaks the site's rules", () => {
    expect(
      REPORT_REASONS.filter((reason) => reportCategoryOf(reason) === "illegal")
    ).toEqual(["illegal_content"]);
    expect(RULES_REASONS).toEqual(["spam", "harassment", "other"]);
  });

  it("refuses a reason outside the catalog, whatever its type", () => {
    expect(REPORT_REASONS.every(isReportReason)).toBe(true);
    expect(["rude", "", 0, null].some(isReportReason)).toBe(false);
  });
});

it("gives one stored report one short reference", () => {
  expect(reportReferenceOf("cm5abcd12000008l4x7k2q9zt")).toBe("R-X7K2Q9ZT");
});

describe("what the browser accepts", () => {
  it("reads an acknowledgement", () => {
    expect(isReportReceipt({ status: "pending", reference: "R-1" })).toBe(true);
    expect(isReportReceipt({ status: "reviewed", reference: "R-1" })).toBe(
      false
    );
    expect(isReportReceipt({ status: "pending" })).toBe(false);
  });

  it("reads a queue, and refuses one with a case it cannot show", () => {
    const report = {
      id: "r1",
      reference: "R-1",
      reason: "spam",
      explanation: "",
      createdAt: "2026-12-26T10:00:00.000Z",
      reporter: null,
    };
    const reported = {
      target: { type: "deck", id: "d1" },
      item: null,
      isOwn: false,
      reportCount: 1,
      reports: [report],
    };
    const shown = {
      name: "Atraxa",
      text: null,
      author: null,
      authorLabel: null,
      path: null,
      isPublic: true,
      isHidden: false,
    };

    expect(isReportQueueResponse({ cases: [reported] })).toBe(true);
    expect(
      isReportQueueResponse({ cases: [{ ...reported, item: shown }] })
    ).toBe(true);
    for (const broken of [
      { ...reported, target: { type: "playlist", id: "d1" } },
      { ...reported, item: { ...shown, isPublic: "yes" } },
      { ...reported, reports: [{ ...report, reason: "rude" }] },
    ]) {
      expect(isReportQueueResponse({ cases: [broken] })).toBe(false);
    }
  });
});
