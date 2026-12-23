/**
 * The "last edited" ranges of the library's filter (I-01, the library filter
 * line of 2026-11-20): which edits each one holds, at its edges.
 */
import { describe, expect, it } from "vitest";
import { isEditedWithin, type EditedRange } from "./deck-edited-range";

const NOW = new Date("2026-12-23T22:00:00.000Z");

describe("isEditedWithin", () => {
  it.each<{ range: EditedRange; editedAt: string; held: boolean }>([
    { range: "last7Days", editedAt: "2026-12-16T22:00:00.000Z", held: true },
    { range: "last7Days", editedAt: "2026-12-16T21:59:59.999Z", held: false },
    { range: "last30Days", editedAt: "2026-11-23T22:00:00.000Z", held: true },
    { range: "last30Days", editedAt: "2026-11-23T21:59:59.999Z", held: false },
    // 184 days, the longest six months of the calendar.
    { range: "over6Months", editedAt: "2026-06-22T22:00:00.000Z", held: false },
    { range: "over6Months", editedAt: "2026-06-22T21:59:59.999Z", held: true },
  ])("$range holds an edit of $editedAt: $held", (example) => {
    expect(isEditedWithin(new Date(example.editedAt), example.range, NOW)).toBe(
      example.held
    );
  });

  it("holds an edit dated just after now, from a server whose clock runs ahead", () => {
    const ahead = new Date("2026-12-23T22:00:05.000Z");

    expect(isEditedWithin(ahead, "last7Days", NOW)).toBe(true);
    expect(isEditedWithin(ahead, "over6Months", NOW)).toBe(false);
  });

  // The filter compares instants, so a clock change or a journey moves nothing.
  it("gives one answer for the same instant written in two time zones", () => {
    const now = new Date("2026-12-24T07:00:00.000+09:00");

    expect(
      isEditedWithin(
        new Date("2026-12-16T17:00:00.000-05:00"),
        "last7Days",
        now
      )
    ).toBe(true);
  });
});
