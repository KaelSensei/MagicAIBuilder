/** What a moderator may decide about a problem report (I-52 slice 5), on the in-memory store. */
import { describe, expect, it } from "vitest";
import { aBugReport } from "./testing/a-bug-report";
import { inMemoryBugReportStore } from "./testing/in-memory-bug-report-store";
import type { BugReportStatus, BugReportTriage } from "./triage";
import { triageBugReport } from "./triage-bug-report";

const REFERENCE = "K7QF2-9XMPT";
const MONDAY = new Date("2026-12-28T09:00:00.000Z");
const TUESDAY = new Date("2026-12-29T09:00:00.000Z");
const WEDNESDAY = new Date("2026-12-30T09:00:00.000Z");

const decided = (
  status: BugReportStatus,
  rest: Partial<BugReportTriage> = {}
): BugReportTriage => ({ status, answer: null, issueNumber: null, ...rest });

/** A stored report, and a moderator who decides about it. */
async function aReport(senderId: string | null = "ada") {
  const reports = inMemoryBugReportStore();
  await reports.add({ report: aBugReport(), senderId });
  return {
    reports,
    decide: (triage: BugReportTriage, seenAt: Date | null, on: Date) =>
      triageBugReport(
        { reference: REFERENCE, triage, seenAt },
        { reports, now: () => on }
      ),
  };
}

describe("a moderator's decision about a problem report", () => {
  it("stores the state, the answer and the issue, with the date", async () => {
    const { reports, decide } = await aReport();
    const triage = decided("confirmed", { answer: "Seen.", issueNumber: 7 });

    expect(await decide(triage, null, MONDAY)).toEqual({ kind: "saved" });
    expect(await reports.readTriage(REFERENCE)).toEqual({
      ...triage,
      triagedAt: MONDAY,
      closedAt: null,
      fromAccount: true,
    });
  });

  it.each([
    ["new", null],
    ["confirmed", null],
    ["fixed", MONDAY],
    ["notReproducible", MONDAY],
    ["duplicate", MONDAY],
    ["wontFix", MONDAY],
  ] as const)("in the state %s, closes it on %s", async (status, closedAt) => {
    const { reports, decide } = await aReport();

    await decide(decided(status, { issueNumber: 7 }), null, MONDAY);

    expect((await reports.readTriage(REFERENCE))?.closedAt).toEqual(closedAt);
  });

  it("keeps the first closing date, and forgets it once the report is open again", async () => {
    const { reports, decide } = await aReport();
    await decide(decided("fixed"), null, MONDAY);

    await decide(decided("duplicate"), MONDAY, TUESDAY);
    expect((await reports.readTriage(REFERENCE))?.closedAt).toEqual(MONDAY);

    await decide(decided("confirmed"), TUESDAY, WEDNESDAY);
    expect((await reports.readTriage(REFERENCE))?.closedAt).toBeNull();
  });

  it.each([
    ["answer", { answer: "Done, really." }],
    ["issue", { issueNumber: 8 }],
  ])("takes a change of the %s alone", async (_what, change) => {
    const { reports, decide } = await aReport();
    const first = decided("fixed", { answer: "Done.", issueNumber: 7 });
    await decide(first, null, MONDAY);

    await decide({ ...first, ...change }, MONDAY, TUESDAY);

    expect(await reports.readTriage(REFERENCE)).toMatchObject({
      ...first,
      ...change,
      triagedAt: TUESDAY,
    });
  });

  it("changes nothing when somebody else decided first", async () => {
    const { reports, decide } = await aReport();
    await decide(decided("fixed"), null, MONDAY);

    expect(await decide(decided("wontFix"), null, TUESDAY)).toEqual({
      kind: "changed-meanwhile",
    });
    expect((await reports.readTriage(REFERENCE))?.status).toBe("fixed");
  });

  it("answers a decision sent twice as saved, and keeps its date", async () => {
    const { reports, decide } = await aReport();
    await decide(decided("fixed", { answer: "Done." }), null, MONDAY);

    expect(
      await decide(decided("fixed", { answer: "Done." }), null, TUESDAY)
    ).toEqual({ kind: "saved" });
    expect((await reports.readTriage(REFERENCE))?.triagedAt).toEqual(MONDAY);
  });

  it("refuses to answer an anonymous report, but takes its state and its issue", async () => {
    const { decide } = await aReport(null);

    expect(
      await decide(decided("fixed", { answer: "Done." }), null, MONDAY)
    ).toEqual({ kind: "nobody-to-answer" });
    expect(
      await decide(decided("fixed", { issueNumber: 7 }), null, MONDAY)
    ).toEqual({ kind: "saved" });
  });

  it("finds no report that does not exist", async () => {
    const reports = inMemoryBugReportStore();

    expect(
      await triageBugReport(
        { reference: REFERENCE, triage: decided("fixed"), seenAt: null },
        { reports, now: () => MONDAY }
      )
    ).toEqual({ kind: "not-found" });
  });
});
