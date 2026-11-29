/**
 * I-16 slice 6: the browser's copy of the commitment index. It keeps one
 * read in flight and asks once more for the edits saved during it, holds the
 * newest answer, and asks again after a failed load only once the back-off
 * has passed.
 *
 * Sociable at the HTTP boundary: the real store, MSW serving the commitment
 * route (ADR 0005, rule 4). Only `Date` is faked, so the back-off can pass
 * without waiting. A request no handler serves fails the test.
 */
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PrintingCommitment } from "./commitment-index";
import { useCopyCommitmentStore } from "./copy-commitment-store";
import { useDeckStore } from "@/lib/deck/store";
import { setupMsw } from "@/test/msw";

const COMMITMENTS_ROUTE = "/api/collection/commitments";
const NOW = new Date("2026-11-29T12:00:00.000Z");

/** Mind Stone, `owned` copies, `committed` of them in "deck-a". */
function mindStone(owned: number, committed: number): PrintingCommitment {
  return {
    scryfallId: "mind-stone",
    owned,
    committed,
    free: owned - committed,
    decks:
      committed === 0
        ? []
        : [{ deckId: "deck-a", deckName: "Artifacts", quantity: committed }],
  };
}

/** The answers the route gives, in order; the last one repeats. */
let answers: readonly (PrintingCommitment | "failure")[] = [];
let reads = 0;

/** One promise a handler waits on, and the call that lets it go on. */
function aGate() {
  let open: () => void = () => undefined;
  const opened = new Promise<void>((resolve) => {
    open = resolve;
  });
  return { opened, open: () => open() };
}

function answer(entry: PrintingCommitment | "failure") {
  return entry === "failure"
    ? HttpResponse.json({ error: "commitments-unavailable" }, { status: 500 })
    : HttpResponse.json({ printings: [entry] });
}

function mindStoneHeld() {
  return useCopyCommitmentStore.getState().byId.get("mind-stone");
}

describe("useCopyCommitmentStore", () => {
  const server = setupMsw(
    http.get(COMMITMENTS_ROUTE, () => {
      const entry = answers[Math.min(reads, answers.length - 1)];
      reads += 1;
      return answer(entry ?? "failure");
    })
  );

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
    answers = [];
    reads = 0;
    useCopyCommitmentStore.setState(
      useCopyCommitmentStore.getInitialState(),
      true
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("sends nothing for an edit made before anything asked for the index", async () => {
    answers = [mindStone(2, 1)];

    await useCopyCommitmentStore.getState().invalidate();

    expect(reads).toBe(0);
    expect(useCopyCommitmentStore.getState().status).toBe("idle");
  });

  it("keeps the newest index when an older read answers last", async () => {
    answers = [mindStone(2, 1)];
    await useCopyCommitmentStore.getState().load();
    const lateRead = aGate();
    server.use(
      http.get(
        COMMITMENTS_ROUTE,
        async () => {
          await lateRead.opened;
          return answer(mindStone(2, 2));
        },
        { once: true }
      ),
      http.get(COMMITMENTS_ROUTE, () => answer(mindStone(3, 2)), { once: true })
    );

    const older = useCopyCommitmentStore.getState().invalidate();
    await useCopyCommitmentStore.getState().invalidate();
    lateRead.open();
    await older;

    expect(mindStoneHeld()).toEqual(mindStone(3, 2));
    expect(useCopyCommitmentStore.getState().status).toBe("ready");
  });

  it("asks once more, not once per edit, for edits saved while a read is in flight", async () => {
    answers = [mindStone(2, 1), mindStone(2, 2), mindStone(3, 2)];
    await useCopyCommitmentStore.getState().load();
    const heldRead = aGate();
    server.use(
      http.get(
        COMMITMENTS_ROUTE,
        async () => {
          reads += 1;
          await heldRead.opened;
          return answer(mindStone(2, 2));
        },
        { once: true }
      )
    );

    const inFlight = useCopyCommitmentStore.getState().invalidate();
    await useCopyCommitmentStore.getState().invalidate();
    await useCopyCommitmentStore.getState().invalidate();
    await useCopyCommitmentStore.getState().invalidate();
    heldRead.open();
    await inFlight;

    expect(reads).toBe(3);
    expect(mindStoneHeld()).toEqual(mindStone(3, 2));
    expect(useCopyCommitmentStore.getState().status).toBe("ready");
  });

  it("asks again once the back-off has passed, and holds the index it gets", async () => {
    answers = ["failure", mindStone(2, 1)];
    await useCopyCommitmentStore.getState().load();
    expect(useCopyCommitmentStore.getState().status).toBe("unavailable");

    vi.setSystemTime(NOW.getTime() + 9_999);
    await useCopyCommitmentStore.getState().load();
    expect(reads).toBe(1);

    vi.setSystemTime(NOW.getTime() + 10_000);
    await useCopyCommitmentStore.getState().load();

    expect(reads).toBe(2);
    expect(mindStoneHeld()).toEqual(mindStone(2, 1));
  });

  it("waits twice as long after a second failure in a row", async () => {
    answers = ["failure", "failure", mindStone(2, 1)];
    await useCopyCommitmentStore.getState().load();
    vi.setSystemTime(NOW.getTime() + 10_000);
    await useCopyCommitmentStore.getState().load();
    expect(reads).toBe(2);

    vi.setSystemTime(NOW.getTime() + 10_000 + 19_999);
    await useCopyCommitmentStore.getState().load();
    expect(reads).toBe(2);

    vi.setSystemTime(NOW.getTime() + 10_000 + 20_000);
    await useCopyCommitmentStore.getState().load();
    expect(reads).toBe(3);
  });

  it("starts the back-off afresh after a load that succeeded", async () => {
    answers = ["failure", mindStone(2, 1), "failure", mindStone(2, 2)];
    await useCopyCommitmentStore.getState().load();
    vi.setSystemTime(NOW.getTime() + 10_000);
    await useCopyCommitmentStore.getState().load();
    await useCopyCommitmentStore.getState().invalidate();
    expect(useCopyCommitmentStore.getState().status).toBe("unavailable");

    vi.setSystemTime(NOW.getTime() + 20_000);
    await useCopyCommitmentStore.getState().load();

    expect(reads).toBe(4);
    expect(mindStoneHeld()).toEqual(mindStone(2, 2));
  });

  describe("a store reset", () => {
    /** Empties the store, as a test's setup or a sign-out does. */
    function resetStore(): void {
      useCopyCommitmentStore.setState(
        useCopyCommitmentStore.getInitialState(),
        true
      );
    }

    it("forgets the read in flight and the one more read asked during it", async () => {
      answers = [mindStone(2, 1), mindStone(3, 1)];
      await useCopyCommitmentStore.getState().load();
      const heldRead = aGate();
      server.use(
        http.get(
          COMMITMENTS_ROUTE,
          async () => {
            reads += 1;
            await heldRead.opened;
            return answer(mindStone(2, 2));
          },
          { once: true }
        )
      );
      const inFlight = useCopyCommitmentStore.getState().invalidate();
      await useCopyCommitmentStore.getState().invalidate();

      resetStore();
      heldRead.open();
      await inFlight;
      expect(reads).toBe(2);
      expect(useCopyCommitmentStore.getState().status).toBe("idle");

      await useCopyCommitmentStore.getState().load();

      expect(reads).toBe(3);
      expect(mindStoneHeld()).toEqual(mindStone(3, 1));
    });

    it("forgets the read due once the deck writes have settled", async () => {
      answers = [mindStone(2, 1)];
      await useCopyCommitmentStore.getState().load();
      useDeckStore.setState({ isSyncing: true });
      useDeckStore.setState({ isSyncing: false });

      resetStore();
      const heldRead = aGate();
      server.use(
        http.get(
          COMMITMENTS_ROUTE,
          async () => {
            reads += 1;
            await heldRead.opened;
            return answer(mindStone(3, 1));
          },
          { once: true }
        )
      );
      const loading = useCopyCommitmentStore.getState().load();
      await new Promise((resolve) => setTimeout(resolve, 0));
      heldRead.open();
      await loading;

      expect(reads).toBe(2);
      expect(mindStoneHeld()).toEqual(mindStone(3, 1));
    });
  });

  it("drops the counts it held when a read after an edit fails", async () => {
    answers = [mindStone(2, 1), "failure"];
    await useCopyCommitmentStore.getState().load();

    await useCopyCommitmentStore.getState().invalidate();

    expect(useCopyCommitmentStore.getState().status).toBe("unavailable");
    expect(mindStoneHeld()).toBeUndefined();
  });
});
