/**
 * Filing a report and reading the moderators' queue, over in-memory ports
 * (I-38 requirements 2.1, 2.4 and 2.5).
 */
import { describe, expect, it } from "vitest";
import type { ReportedItem, ReportTarget } from "./report-contract";
import {
  closeReports,
  fileReport,
  readReportQueue,
  type FileReportCommand,
} from "./report-use-cases";
import {
  inMemoryReportStore,
  inMemoryReportTargets,
  type FakeTarget,
} from "./testing/report-fakes";

const AUTHOR = "author-1";
const REPORTER = "reporter-1";
const COMMENT: ReportTarget = { type: "comment", id: "comment-1" };
const ITEM: ReportedItem = {
  name: "Atraxa",
  text: "Rude words",
  author: "ana",
  authorLabel: "Ana (@ana)",
  path: "/deck/deck-1#comment-comment-1",
  isPublic: true,
  isHidden: false,
};
const PUBLIC_COMMENT: FakeTarget = {
  named: COMMENT,
  facts: { authorId: AUTHOR, isPublic: true, alsoSeenBy: "deck-owner" },
  item: ITEM,
};

function portsWith(...seed: readonly FakeTarget[]) {
  return {
    targets: inMemoryReportTargets(seed),
    reports: inMemoryReportStore(),
  };
}

function report(overrides: Partial<FileReportCommand> = {}): FileReportCommand {
  return {
    target: COMMENT,
    reporterId: REPORTER,
    reason: "harassment",
    explanation: "It insults me.",
    ...overrides,
  };
}

describe("fileReport", () => {
  it("files a waiting report and answers its reference", async () => {
    const ports = portsWith(PUBLIC_COMMENT);

    const result = await fileReport(report(), ports);

    expect(result).toEqual({
      kind: "filed",
      receipt: { status: "pending", reference: "R-REPORT-1" },
    });
    expect(ports.reports.rows.get("report-1")?.draft).toEqual({
      reporterId: REPORTER,
      target: COMMENT,
      reason: "harassment",
      explanation: "It insults me.",
    });
  });

  it("answers not-found for an item that does not exist, and stores nothing", async () => {
    const ports = portsWith();

    expect(await fileReport(report(), ports)).toEqual({ kind: "not-found" });
    expect(ports.reports.rows.size).toBe(0);
  });

  it("answers a private item as a missing one, and stores nothing", async () => {
    const ports = portsWith({
      ...PUBLIC_COMMENT,
      facts: { authorId: AUTHOR, isPublic: false, alsoSeenBy: "deck-owner" },
    });

    expect(await fileReport(report(), ports)).toEqual({ kind: "not-found" });
    expect(ports.reports.rows.size).toBe(0);
  });

  it("refuses the author's report of their own item, and stores nothing", async () => {
    const ports = portsWith(PUBLIC_COMMENT);

    expect(await fileReport(report({ reporterId: AUTHOR }), ports)).toEqual({
      kind: "own-content",
    });
    expect(ports.reports.rows.size).toBe(0);
  });

  it("stores the deck a share link opens, never the link's token", async () => {
    const ports = portsWith({
      named: { type: "shareLink", id: "secret-token" },
      stored: { type: "shareLink", id: "deck-1" },
      facts: { authorId: AUTHOR, isPublic: true, alsoSeenBy: null },
    });

    await fileReport(
      report({ target: { type: "shareLink", id: "secret-token" } }),
      ports
    );

    expect(JSON.stringify([...ports.reports.rows.values()])).not.toContain(
      "secret-token"
    );
    expect(ports.reports.rows.get("report-1")?.draft.target.id).toBe("deck-1");
  });

  it("tells the reporter when a moderator already closed their report", async () => {
    const ports = portsWith(PUBLIC_COMMENT);
    await fileReport(report(), ports);
    await closeReports(
      { reportIds: ["report-1"], decision: "dismissed", moderatorId: "mod" },
      ports
    );

    expect(await fileReport(report(), ports)).toEqual({
      kind: "filed",
      receipt: { status: "closed", reference: "R-REPORT-1" },
    });
  });
});

describe("readReportQueue", () => {
  it("joins the reports of one item into one case, with the item as it is now", async () => {
    const ports = portsWith(PUBLIC_COMMENT);
    await fileReport(report(), ports);
    await fileReport(
      report({ reporterId: "reporter-2", reason: "spam" }),
      ports
    );

    const queue = await readReportQueue("mod", ports);

    expect(queue).toEqual([
      {
        target: COMMENT,
        item: ITEM,
        isOwn: false,
        reportCount: 2,
        reports: [
          {
            id: "report-1",
            reference: "R-REPORT-1",
            reason: "harassment",
            explanation: "It insults me.",
            createdAt: "2026-12-26T10:00:00.000Z",
            reporter: REPORTER,
          },
          expect.objectContaining({ id: "report-2", reason: "spam" }),
        ],
      },
    ]);
  });

  it("keeps the case of an item that was deleted since", async () => {
    const ports = portsWith({ named: COMMENT, facts: PUBLIC_COMMENT.facts });
    await fileReport(report(), ports);

    const [reported] = await readReportQueue("mod", ports);

    expect(reported).toMatchObject({ target: COMMENT, item: null });
  });
});

it("leaves in the queue a report that came after the moderator read the case", async () => {
  const ports = portsWith(PUBLIC_COMMENT);
  await fileReport(report(), ports);
  const [read] = await readReportQueue("mod", ports);
  await fileReport(report({ reporterId: "reporter-2" }), ports);

  const closed = await closeReports(
    {
      reportIds: read?.reports.map(({ id }) => id) ?? [],
      decision: "reviewed",
      moderatorId: "mod",
    },
    ports
  );

  expect(closed).toEqual({ kind: "closed", count: 1 });
  const [left] = await readReportQueue("mod", ports);
  expect(left?.reports.map(({ id }) => id)).toEqual(["report-2"]);
});

describe("a report about the moderator's own content", () => {
  it("is marked as theirs in the queue, and only for them", async () => {
    const ports = portsWith(PUBLIC_COMMENT);
    await fileReport(report(), ports);

    expect((await readReportQueue(AUTHOR, ports))[0]?.isOwn).toBe(true);
    expect((await readReportQueue("mod", ports))[0]?.isOwn).toBe(false);
  });

  it("cannot be closed by them, and stays for another moderator", async () => {
    const ports = portsWith(PUBLIC_COMMENT);
    await fileReport(report(), ports);
    const closing = { reportIds: ["report-1"], decision: "dismissed" } as const;

    expect(
      await closeReports({ ...closing, moderatorId: AUTHOR }, ports)
    ).toEqual({ kind: "own-content" });
    expect(ports.reports.rows.get("report-1")?.status).toBe("pending");
    expect(
      await closeReports({ ...closing, moderatorId: "mod" }, ports)
    ).toEqual({ kind: "closed", count: 1 });
  });
});
