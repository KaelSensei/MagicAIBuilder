/**
 * When the builder asks the server whether the open deck is legal, and which answer it believes
 * (I-42 slice 2). MSW stands in for `GET /api/decks/[id]/legality`; the hook, its request and the
 * query client are the real ones.
 */
import { onlineManager } from "@tanstack/react-query";
import { act, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aLegalityVerdict } from "@/test/builders/legality";
import { setupMsw } from "@/test/msw";
import { aTestQueryClient, renderHookWithProviders } from "@/test/render";
import { useDeckLegality } from "./useDeckLegality";

/** Long enough for two renders in a row to count as one change. */
const DELAY_MS = 40;

/** Several times the delay: a request that was going to leave has left. */
const LONG_ENOUGH_MS = 200;

const pause = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/** Lets `ms` go by in short steps: React applies a state change only when an `act` ends. */
async function letPass(ms: number): Promise<void> {
  const step = 10;
  const steps = Array.from({ length: Math.ceil(ms / step) });
  await steps.reduce<Promise<void>>(
    (before) => before.then(() => act(() => pause(step))),
    Promise.resolve()
  );
}

const SOL_RING = aDeckCard({ id: "r1", scryfallId: "s1", name: "Sol Ring" });
const MANA_CRYPT = aDeckCard({
  id: "r2",
  scryfallId: "s2",
  name: "Mana Crypt",
});
const PONDER = aDeckCard({ id: "r3", scryfallId: "s3", name: "Ponder" });

/** One request the server received, answered when the test says so. */
interface ReceivedCheck {
  readonly deckId: string;
  readonly signal: AbortSignal;
  readonly answer: (response: Response) => void;
}

let received: ReceivedCheck[] = [];

setupMsw(
  http.get<{ id: string }>("/api/decks/:id/legality", ({ params, request }) => {
    return new Promise<Response>((answer) => {
      received.push({ deckId: params.id, signal: request.signal, answer });
    });
  })
);

/** Waits for the `count`th request, and returns it. */
async function check(count: number): Promise<ReceivedCheck> {
  await waitFor(() => expect(received).toHaveLength(count));
  return received[count - 1];
}

async function answer(
  request: ReceivedCheck,
  response: Response
): Promise<void> {
  await act(async () => {
    request.answer(response);
    await pause(0);
  });
}

function renderCheck(deck: Deck, isSaving = false) {
  const initial = { deck, isSaving };
  let props = initial;
  // The app's client sends a failed read again twice (`providers.tsx`); the test kit's never does.
  const queryClient = aTestQueryClient();
  queryClient.setDefaultOptions({ queries: { retry: 2 } });
  const rendered = renderHookWithProviders(
    () => useDeckLegality({ ...props, delayMs: DELAY_MS }),
    { queryClient }
  );
  return {
    result: rendered.result,
    /** Renders the hook with the deck or the saving state changed. */
    change: (next: Partial<typeof initial>) => {
      props = { ...props, ...next };
      rendered.rerender();
    },
  };
}

beforeEach(() => {
  received = [];
});

afterEach(() => {
  vi.useRealTimers();
  onlineManager.setOnline(true);
});

describe("useDeckLegality", () => {
  it("asks the server when the deck opens and gives its verdict", async () => {
    const { result } = renderCheck(aDeck({ id: "deck-7", cards: [SOL_RING] }));
    expect(result.current.check).toEqual({
      status: "checking",
      previous: null,
    });

    const request = await check(1);
    await answer(request, HttpResponse.json(aLegalityVerdict()));

    expect(request.deckId).toBe("deck-7");
    await waitFor(() =>
      expect(result.current.check).toEqual({
        status: "checked",
        verdict: aLegalityVerdict(),
      })
    );
    expect(result.current.heldNames).toEqual(new Set(["Sol Ring"]));
  });

  it("asks once for changes close together, about the last of them", async () => {
    // The test moves the clock, so a slow machine cannot turn two close changes into distant ones.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    const advance = (ms: number) => act(() => vi.advanceTimersByTime(ms));
    const { result, change } = renderCheck(aDeck({ cards: [SOL_RING] }));
    advance(DELAY_MS / 4);
    change({ deck: aDeck({ cards: [SOL_RING, PONDER] }) });
    advance(DELAY_MS / 4);
    change({ deck: aDeck({ cards: [SOL_RING, PONDER, MANA_CRYPT] }) });
    advance(LONG_ENOUGH_MS);
    vi.useRealTimers();

    const request = await check(1);
    await letPass(LONG_ENOUGH_MS);
    await answer(request, HttpResponse.json(aLegalityVerdict()));

    expect(received).toHaveLength(1);
    await waitFor(() => expect(result.current.check.status).toBe("checked"));
  });

  it("asks nothing while a change is on its way to the server", async () => {
    const { change } = renderCheck(aDeck({ cards: [SOL_RING] }), true);
    await letPass(LONG_ENOUGH_MS);
    expect(received).toHaveLength(0);

    change({ isSaving: false });

    await check(1);
    expect(received).toHaveLength(1);
  });

  it.each<[string, Deck]>([
    ["a guest deck", aDeck({ id: GUEST_DECK_ID, cards: [SOL_RING] })],
    ["a deck with no card", aDeck()],
  ])("asks nothing for %s", async (_deck, deck) => {
    const { result } = renderCheck(deck);
    await letPass(LONG_ENOUGH_MS);

    expect(received).toHaveLength(0);
    expect(result.current.check).toEqual({ status: "off" });
  });

  it("says the check did not run when the request fails, and asks again on retry", async () => {
    const { result } = renderCheck(aDeck({ cards: [SOL_RING] }));
    const failed = await check(1);
    await answer(failed, HttpResponse.json({ error: "down" }, { status: 502 }));
    await waitFor(() =>
      expect(result.current.check).toEqual({ status: "failed" })
    );

    act(() => result.current.retry());
    const retried = await check(2);
    await answer(retried, HttpResponse.json(aLegalityVerdict()));

    await waitFor(() => expect(result.current.check.status).toBe("checked"));
  });

  it("says the check did not run without a connection, instead of waiting for one", async () => {
    onlineManager.setOnline(false);
    const { result } = renderCheck(aDeck({ cards: [SOL_RING] }));

    await answer(await check(1), HttpResponse.error());

    await waitFor(() =>
      expect(result.current.check).toEqual({ status: "failed" })
    );
  });

  it("aborts the request still running when the deck changes, and believes only the new answer", async () => {
    const { result, change } = renderCheck(aDeck({ cards: [SOL_RING] }));
    const first = await check(1);

    change({ deck: aDeck({ cards: [SOL_RING, MANA_CRYPT] }) });
    const second = await check(2);
    const banned = aLegalityVerdict({ name: "Mana Crypt", reason: "banned" });
    await answer(second, HttpResponse.json(banned));
    await answer(first, HttpResponse.json(aLegalityVerdict()));

    expect(first.signal.aborted).toBe(true);
    await waitFor(() =>
      expect(result.current.check).toEqual({
        status: "checked",
        verdict: banned,
      })
    );
  });

  it("keeps the last verdict at hand while a change of cards is checked, not after a change of format", async () => {
    const { result, change } = renderCheck(aDeck({ cards: [MANA_CRYPT] }));
    const banned = aLegalityVerdict({ name: "Mana Crypt", reason: "banned" });
    await answer(await check(1), HttpResponse.json(banned));
    await waitFor(() => expect(result.current.check.status).toBe("checked"));

    change({ deck: aDeck({ cards: [MANA_CRYPT, PONDER] }), isSaving: true });
    expect(result.current.check).toEqual({
      status: "checking",
      previous: banned,
    });

    change({ deck: aDeck({ format: "vintage", cards: [MANA_CRYPT] }) });
    expect(result.current.check).toEqual({
      status: "checking",
      previous: null,
    });
  });

  it("does not ask again when a save changes no card", async () => {
    const deck = aDeck({ cards: [SOL_RING] });
    const { result, change } = renderCheck(deck);
    await answer(await check(1), HttpResponse.json(aLegalityVerdict()));
    await waitFor(() => expect(result.current.check.status).toBe("checked"));

    change({ deck: { ...deck, name: "Renamed" }, isSaving: true });
    change({ isSaving: false });
    await letPass(LONG_ENOUGH_MS);

    expect(received).toHaveLength(1);
    expect(result.current.check.status).toBe("checked");
  });

  it("waits again when a change is undone before it was saved", async () => {
    const before = aDeck({ cards: [SOL_RING] });
    const { change } = renderCheck(before);
    await check(1);

    // The store shows the undone change one render before it counts the write as on its way.
    change({ deck: aDeck({ cards: [SOL_RING, PONDER] }), isSaving: true });
    change({ deck: before, isSaving: false });
    change({ isSaving: true });
    await letPass(LONG_ENOUGH_MS);

    expect(received).toHaveLength(1);
  });

  it("asks again each time the deck is opened", async () => {
    const queryClient = aTestQueryClient();
    const deck = aDeck({ cards: [SOL_RING] });
    const open = () =>
      renderHookWithProviders(
        () => useDeckLegality({ deck, isSaving: false, delayMs: DELAY_MS }),
        { queryClient }
      );
    const first = open();
    await answer(await check(1), HttpResponse.json(aLegalityVerdict()));
    await waitFor(() =>
      expect(first.result.current.check.status).toBe("checked")
    );
    first.unmount();
    // The query client drops an unwatched answer on its next timer tick.
    await letPass(DELAY_MS);

    const second = open();

    expect(second.result.current.check).toEqual({
      status: "checking",
      previous: null,
    });
    await check(2);
    expect(received).toHaveLength(2);
  });
});
