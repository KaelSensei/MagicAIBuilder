/**
 * Hiding, restoring and telling the author why, over in-memory ports (I-38
 * requirements 3.1 to 3.5).
 */
import { describe, expect, it, vi } from "vitest";
import type { ReportedItem } from "@/lib/community/reports/report-contract";
import { inMemoryReportTargets } from "@/lib/community/reports/testing/report-fakes";
import {
  moderatedTargetOf,
  type DecisionRequest,
  type ModeratedTarget,
} from "./decision-contract";
import { decide, readHiddenItems, readStatements } from "./decision-use-cases";
import { inMemoryDecisionStore } from "./testing/decision-fakes";

const AUTHOR = "author-1";
const MODERATOR = "moderator-1";
const COMMENT: ModeratedTarget = { type: "comment", id: "comment-1" };
const ITEM: ReportedItem = {
  name: "Atraxa",
  text: "Buy my cards",
  author: "ana",
  authorLabel: "Ana (@ana)",
  path: "/deck/deck-1#comment-comment-1",
  isPublic: true,
  isHidden: false,
};
const HIDE: DecisionRequest = {
  action: "hide",
  target: COMMENT,
  ground: "rules",
  facts: "It is an advert.",
  reportIds: ["report-1"],
};
const RESTORE: DecisionRequest = {
  action: "restore",
  target: COMMENT,
  facts: "It was no advert.",
};

function ports({ authorId = AUTHOR }: { authorId?: string | null } = {}) {
  const decisions = inMemoryDecisionStore();
  decisions.waiting.set("report-1", {
    id: "report-1",
    target: COMMENT,
    reporterId: "reporter-1",
  });
  return {
    decisions,
    targets: inMemoryReportTargets([
      {
        named: COMMENT,
        facts: { authorId, isPublic: true, alsoSeenBy: null },
        item: ITEM,
      },
    ]),
    cache: { purge: vi.fn<() => void>() },
  };
}

describe("decide", () => {
  it("records whose content was hidden, by whom and after a report", async () => {
    const wired = ports();

    expect(await decide(HIDE, MODERATOR, wired)).toEqual({
      kind: "done",
      changed: true,
    });

    expect(wired.decisions.rows).toEqual([
      expect.objectContaining({
        authorId: AUTHOR,
        moderatorId: MODERATOR,
        origin: "report",
        ground: "rules",
        facts: "It is an advert.",
      }),
    ]);
    expect(wired.decisions.waiting.size).toBe(0);
    expect(wired.cache.purge).toHaveBeenCalledOnce();
  });

  it("changes nothing the second time, and purges the caches again", async () => {
    const wired = ports();
    await decide(HIDE, MODERATOR, wired);

    expect(await decide(HIDE, MODERATOR, wired)).toEqual({
      kind: "done",
      changed: false,
    });
    expect(wired.decisions.rows).toHaveLength(1);
    expect(wired.cache.purge).toHaveBeenCalledTimes(2);
  });

  it.each([HIDE, RESTORE])(
    "refuses a moderator's $action of their own content",
    async (request) => {
      const wired = ports({ authorId: MODERATOR });

      expect(await decide(request, MODERATOR, wired)).toEqual({
        kind: "own-content",
      });
      expect(wired.decisions.rows).toEqual([]);
      expect(wired.decisions.waiting.size).toBe(1);
    }
  );

  it("answers not-found for an item that is gone, and records nothing", async () => {
    const wired = ports();
    const gone: DecisionRequest = {
      ...HIDE,
      target: { type: "comment", id: "gone" },
    };

    expect(await decide(gone, MODERATOR, wired)).toEqual({ kind: "not-found" });
    expect(wired.decisions.rows).toEqual([]);
    expect(wired.cache.purge).not.toHaveBeenCalled();
  });

  it("has nothing to hide behind a wishlist", () => {
    expect(moderatedTargetOf({ type: "wishlist", id: "list-1" })).toBeNull();
  });

  it("hides the deck behind a reported share link", () => {
    expect(moderatedTargetOf({ type: "shareLink", id: "deck-1" })).toEqual({
      type: "deck",
      id: "deck-1",
    });
  });
});

describe("readHiddenItems", () => {
  it("lists what is hidden with its reasons, until it is restored", async () => {
    const wired = ports();
    await decide(HIDE, MODERATOR, wired);

    expect(await readHiddenItems(AUTHOR, wired)).toEqual([
      {
        target: COMMENT,
        item: ITEM,
        isOwn: true,
        reasons: {
          ground: "rules",
          facts: "It is an advert.",
          decidedAt: "2026-12-27T10:00:00.000Z",
        },
      },
    ]);

    await decide(RESTORE, MODERATOR, wired);
    expect(await readHiddenItems(MODERATOR, wired)).toEqual([]);
  });
});

describe("readStatements", () => {
  it("tells the author what was decided and why, and which decision holds", async () => {
    const wired = ports();
    await decide(HIDE, MODERATOR, wired);
    expect(await readStatements(AUTHOR, wired)).toEqual([
      expect.objectContaining({
        name: "Atraxa",
        action: "hide",
        origin: "report",
        ground: "rules",
        facts: "It is an advert.",
        isInForce: true,
      }),
    ]);

    await decide(RESTORE, MODERATOR, wired);

    const statements = await readStatements(AUTHOR, wired);
    expect(
      statements.map(({ action, isInForce }) => [action, isInForce])
    ).toEqual([
      ["restore", false],
      ["hide", false],
    ]);
  });

  it("gives another player nothing", async () => {
    const wired = ports();
    await decide(HIDE, MODERATOR, wired);

    expect(await readStatements("someone-else", wired)).toEqual([]);
  });
});
