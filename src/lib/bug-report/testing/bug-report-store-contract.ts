/**
 * What every {@link BugReportStore} must do, run against the database adapter
 * and the in-memory one (ADR 0005).
 *
 * @module bug-report/testing/bug-report-store-contract
 */
import { describe, expect, it } from "vitest";
import type { BugReportStore } from "@/lib/bug-report/bug-report-store";
import { aBugReport } from "./a-bug-report";

/** @param makeStore - an empty store whose reports are dated by `now` */
export function describeBugReportStoreContract(
  makeStore: (now: () => Date) => BugReportStore
): void {
  /** A store dating each report one minute after the one before. */
  function aStore(): BugReportStore {
    let minute = 0;
    return makeStore(() => new Date(Date.UTC(2026, 11, 26, 10, minute++)));
  }

  async function storeWith(...references: readonly string[]) {
    const store = aStore();
    for (const reference of references) {
      await store.add({ report: aBugReport({ reference }), senderId: null });
    }
    return store;
  }

  describe("a store of problem reports", () => {
    it("gives a report back whole, and says only whether an account sent it", async () => {
      const store = aStore();
      const report = aBugReport(
        { kind: "data", expected: "A price", deckId: "deck-1" },
        { signedIn: true, errorDigest: "2338841203" }
      );

      expect(await store.add({ report, senderId: "ada" })).toBe(true);

      const { reports } = await store.newest(null, 10);
      expect(reports).toEqual([
        {
          reference: "K7QF2-9XMPT",
          receivedAt: new Date("2026-12-26T10:00:00.000Z"),
          kind: "data",
          description: "The mana curve is empty.",
          expected: "A price",
          deckId: "deck-1",
          fromAccount: true,
          page: "/share/[token]",
          locale: "en",
          build: "3041ae6",
          browser: "firefox",
          browserMajor: 146,
          os: "linux",
          viewport: "large",
          errorDigest: "2338841203",
          errorEventId: null,
        },
      ]);
    });

    it("keeps the first report of a reference", async () => {
      const store = await storeWith("AAAAA-AAAAA");
      const again = aBugReport({
        reference: "AAAAA-AAAAA",
        description: "Another text",
      });

      expect(await store.add({ report: again, senderId: null })).toBe(false);

      const { reports } = await store.newest(null, 10);
      expect(reports.map(({ description }) => description)).toEqual([
        "The mana curve is empty.",
      ]);
    });

    it("reads the reports newest first, page by page", async () => {
      const store = await storeWith(
        "AAAAA-AAAAA",
        "BBBBB-BBBBB",
        "CCCCC-CCCCC"
      );

      const first = await store.newest(null, 2);
      expect(first.reports.map(({ reference }) => reference)).toEqual([
        "CCCCC-CCCCC",
        "BBBBB-BBBBB",
      ]);
      expect(first.olderThan).toBe("BBBBB-BBBBB");

      const last = await store.newest(first.olderThan, 2);
      expect(last.reports.map(({ reference }) => reference)).toEqual([
        "AAAAA-AAAAA",
      ]);
      expect(last.olderThan).toBeNull();
    });

    it("has nothing after a report it does not hold", async () => {
      const store = await storeWith("AAAAA-AAAAA");

      expect(await store.newest("ZZZZZ-ZZZZZ", 2)).toEqual({
        reports: [],
        olderThan: null,
      });
    });
  });
}
