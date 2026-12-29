/**
 * What every {@link BugReportStore} must do, run against the database adapter
 * and the in-memory one (ADR 0005).
 *
 * @module bug-report/testing/bug-report-store-contract
 */
import { describe, expect, it } from "vitest";
import type {
  BugReportStore,
  SentBugReport,
  TriageChange,
} from "@/lib/bug-report/bug-report-store";
import { aBugReport } from "./a-bug-report";

const DAY_ONE = new Date("2026-12-27T09:00:00.000Z");
const DAY_TWO = new Date("2026-12-28T09:00:00.000Z");

/** The first triage of a report: fixed, with an answer and an issue. */
function fixed(change: Partial<TriageChange> = {}): TriageChange {
  return {
    reference: "AAAAA-AAAAA",
    triage: { status: "fixed", answer: "It is done.", issueNumber: 42 },
    triagedAt: DAY_ONE,
    closedAt: DAY_ONE,
    replaces: null,
    ...change,
  };
}

const referencesOf = ({
  reports,
}: {
  readonly reports: readonly SentBugReport[];
}) => reports.map(({ reference }) => reference);

/** The accounts the contract sends from; a real database needs their rows. */
export const CONTRACT_SENDERS = ["ada", "ben"] as const;

/**
 * @param makeStore - an empty store whose reports are dated by `now`, and which
 *   knows the {@link CONTRACT_SENDERS} and the deck "deck-1"
 */
export function describeBugReportStoreContract(
  makeStore: (now: () => Date) => BugReportStore | Promise<BugReportStore>
): void {
  /** A store dating each report one minute after the one before. */
  async function aStore(): Promise<BugReportStore> {
    let minute = 0;
    return makeStore(() => new Date(Date.UTC(2026, 11, 26, 10, minute++)));
  }

  const open = (after: string | null, limit: number) =>
    ({ view: "open", after, limit }) as const;

  async function storeWith(...references: readonly string[]) {
    const store = await aStore();
    for (const reference of references) {
      await store.add({ report: aBugReport({ reference }), senderId: null });
    }
    return store;
  }

  describe("a store of problem reports", () => {
    it("gives a report back whole, and says only whether an account sent it", async () => {
      const store = await aStore();
      const report = aBugReport(
        { kind: "data", expected: "A price", deckId: "deck-1" },
        { signedIn: true, errorDigest: "2338841203" }
      );

      expect(await store.add({ report, senderId: "ada" })).toBe(true);

      const { reports } = await store.newest(open(null, 10));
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
          status: "new",
          answer: null,
          issueNumber: null,
          triagedAt: null,
        },
      ]);
    });

    it("tells a moderator which help article the sender was reading", async () => {
      const store = await aStore();
      const report = aBugReport(
        { helpArticle: "import-a-deck" },
        { page: "/help/[slug]" }
      );
      await store.add({ report, senderId: null });

      const { reports } = await store.newest(open(null, 10));

      expect(reports.map(({ page }) => page)).toEqual(["/help/import-a-deck"]);
    });

    it("keeps the first report of a reference", async () => {
      const store = await storeWith("AAAAA-AAAAA");
      const again = aBugReport({
        reference: "AAAAA-AAAAA",
        description: "Another text",
      });

      expect(await store.add({ report: again, senderId: null })).toBe(false);

      const { reports } = await store.newest(open(null, 10));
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

      const first = await store.newest(open(null, 2));
      expect(first.reports.map(({ reference }) => reference)).toEqual([
        "CCCCC-CCCCC",
        "BBBBB-BBBBB",
      ]);
      expect(first.olderThan).toBe("BBBBB-BBBBB");

      const last = await store.newest(open(first.olderThan, 2));
      expect(last.reports.map(({ reference }) => reference)).toEqual([
        "AAAAA-AAAAA",
      ]);
      expect(last.olderThan).toBeNull();
    });

    it("has nothing after a report it does not hold", async () => {
      const store = await storeWith("AAAAA-AAAAA");

      expect(await store.newest(open("ZZZZZ-ZZZZZ", 2))).toEqual({
        reports: [],
        olderThan: null,
      });
    });

    it("continues after a report among others received at the same instant", async () => {
      const store = await makeStore(() => DAY_ONE);
      for (const reference of ["AAAAA-AAAAA", "BBBBB-BBBBB", "CCCCC-CCCCC"]) {
        await store.add({ report: aBugReport({ reference }), senderId: null });
      }

      expect(referencesOf(await store.newest(open("BBBBB-BBBBB", 2)))).toEqual([
        "AAAAA-AAAAA",
      ]);
    });

    it("gives one account its own reports, newest first, without their technical facts", async () => {
      const store = await aStore();
      const send = (reference: string, senderId: string | null) =>
        store.add({ report: aBugReport({ reference }), senderId });
      await send("AAAAA-AAAAA", "ada");
      await send("BBBBB-BBBBB", "ben");
      await send("CCCCC-CCCCC", null);
      await send("DDDDD-DDDDD", "ada");
      await store.saveTriage(fixed());

      const reports = await store.sentBy("ada", 10);

      expect(referencesOf({ reports: await store.sentBy("ada", 1) })).toEqual([
        "DDDDD-DDDDD",
      ]);
      expect(reports).toEqual([
        {
          reference: "DDDDD-DDDDD",
          receivedAt: new Date("2026-12-26T10:03:00.000Z"),
          kind: "bug",
          description: "The mana curve is empty.",
          expected: null,
          status: "new",
          answer: null,
          issueNumber: null,
          triagedAt: null,
        },
        {
          reference: "AAAAA-AAAAA",
          receivedAt: new Date("2026-12-26T10:00:00.000Z"),
          kind: "bug",
          description: "The mana curve is empty.",
          expected: null,
          status: "fixed",
          answer: "It is done.",
          issueNumber: 42,
          triagedAt: DAY_ONE,
        },
      ]);
    });

    it("reads back the triage it saved, and whether somebody can read the answer", async () => {
      const store = await aStore();
      await store.add({
        report: aBugReport({ reference: "AAAAA-AAAAA" }),
        senderId: "ada",
      });

      expect(await store.saveTriage(fixed())).toBe(true);

      expect(await store.readTriage("AAAAA-AAAAA")).toEqual({
        status: "fixed",
        answer: "It is done.",
        issueNumber: 42,
        triagedAt: DAY_ONE,
        closedAt: DAY_ONE,
        fromAccount: true,
      });
      expect(await store.readTriage("ZZZZZ-ZZZZZ")).toBeNull();
    });

    it("refuses a triage that replaces another than the one it holds", async () => {
      const store = await storeWith("AAAAA-AAAAA");
      const later = fixed({
        triage: { status: "wontFix", answer: null, issueNumber: null },
        triagedAt: DAY_TWO,
      });
      await store.saveTriage(fixed());

      expect(await store.saveTriage(later)).toBe(false);
      expect((await store.readTriage("AAAAA-AAAAA"))?.status).toBe("fixed");

      expect(await store.saveTriage({ ...later, replaces: DAY_ONE })).toBe(
        true
      );
      expect((await store.readTriage("AAAAA-AAAAA"))?.status).toBe("wontFix");
      expect(await store.saveTriage(fixed({ reference: "ZZZZZ-ZZZZZ" }))).toBe(
        false
      );
    });

    it("lists the open reports apart from the closed ones", async () => {
      const store = await storeWith("AAAAA-AAAAA", "BBBBB-BBBBB");
      await store.saveTriage(fixed());

      expect(referencesOf(await store.newest(open(null, 10)))).toEqual([
        "BBBBB-BBBBB",
      ]);
      expect(
        referencesOf(
          await store.newest({ view: "closed", after: null, limit: 10 })
        )
      ).toEqual(["AAAAA-AAAAA"]);
    });

    it("skips no report after one that was closed meanwhile", async () => {
      const store = await storeWith(
        "AAAAA-AAAAA",
        "BBBBB-BBBBB",
        "CCCCC-CCCCC"
      );
      await store.saveTriage(fixed({ reference: "CCCCC-CCCCC" }));

      expect(referencesOf(await store.newest(open("CCCCC-CCCCC", 2)))).toEqual([
        "BBBBB-BBBBB",
        "AAAAA-AAAAA",
      ]);
    });
  });
}
