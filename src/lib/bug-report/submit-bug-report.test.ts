/**
 * Receiving a problem report: who it is linked to, which deck it may name and
 * what a repeated request does (I-52 requirements 2.4, 3.3 and 3.5).
 */
import { describe, expect, it } from "vitest";
import type { DeckVisibilityFacts } from "@/lib/community/deck-visibility-policy";
import { REMOVED } from "./scrub-free-text";
import { submitBugReport } from "./submit-bug-report";
import { aBugReport } from "./testing/a-bug-report";
import { inMemoryBugReportStore } from "./testing/in-memory-bug-report-store";

const DECKS: Readonly<Record<string, DeckVisibilityFacts>> = {
  "ada-private": { ownerId: "ada", isPublic: false, shareEnabled: true },
  "ada-public": { ownerId: "ada", isPublic: true, shareEnabled: false },
};

function anInbox() {
  const reports = inMemoryBugReportStore();
  const decks = {
    readDeckFacts: async (deckId: string) => DECKS[deckId] ?? null,
  };
  return { reports, decks };
}

describe("receiving a problem report", () => {
  it("stores an anonymous report and answers its reference", async () => {
    const inbox = anInbox();

    expect(
      await submitBugReport({ report: aBugReport(), viewerId: null }, inbox)
    ).toEqual({ kind: "stored", reference: "K7QF2-9XMPT" });
    expect(inbox.reports.filed()).toEqual([
      { report: aBugReport(), senderId: null },
    ]);
  });

  it("links a report to the account its sender was shown", async () => {
    const inbox = anInbox();
    const report = aBugReport({}, { signedIn: true });

    await submitBugReport({ report, viewerId: "ada" }, inbox);

    expect(inbox.reports.filed()[0]?.senderId).toBe("ada");
  });

  it("stays anonymous when the form said so, even with a session", async () => {
    const inbox = anInbox();

    await submitBugReport({ report: aBugReport(), viewerId: "ada" }, inbox);

    expect(inbox.reports.filed()[0]?.senderId).toBeNull();
  });

  it("removes secrets again, because a request need not come from the form", async () => {
    const inbox = anInbox();
    const report = aBugReport({
      description: "I am ana@example.org",
      expected: "Bearer abc123def456",
    });

    await submitBugReport({ report, viewerId: null }, inbox);

    expect(inbox.reports.filed()[0]?.report).toMatchObject({
      description: `I am ${REMOVED}`,
      expected: REMOVED,
    });
  });

  it("stores a report sent twice once, and answers the same reference", async () => {
    const inbox = anInbox();
    const command = { report: aBugReport(), viewerId: null };

    await submitBugReport(command, inbox);

    expect(await submitBugReport(command, inbox)).toEqual({
      kind: "already-stored",
      reference: "K7QF2-9XMPT",
    });
    expect(inbox.reports.filed()).toHaveLength(1);
  });

  it.each([
    ["the sender's own private deck", "ada-private", "ada"],
    ["the sender's own public deck", "ada-public", "ada"],
    ["another player's public deck", "ada-public", "grace"],
    ["a public deck, signed out", "ada-public", null],
  ])("attaches %s", async (_which, deckId, viewerId) => {
    const inbox = anInbox();
    const report = aBugReport({ deckId }, { signedIn: viewerId !== null });

    const result = await submitBugReport({ report, viewerId }, inbox);

    expect(result.kind).toBe("stored");
    expect(inbox.reports.filed()[0]?.report.deckId).toBe(deckId);
  });

  it.each([
    ["another player's private deck", "ada-private", "grace"],
    ["a private deck, signed out", "ada-private", null],
    ["a deck that does not exist", "no-such-deck", "ada"],
  ])("refuses %s and stores nothing", async (_which, deckId, viewerId) => {
    const inbox = anInbox();
    const report = aBugReport({ deckId }, { signedIn: viewerId !== null });

    expect(await submitBugReport({ report, viewerId }, inbox)).toEqual({
      kind: "deck-unavailable",
    });
    expect(inbox.reports.filed()).toEqual([]);
  });
});
