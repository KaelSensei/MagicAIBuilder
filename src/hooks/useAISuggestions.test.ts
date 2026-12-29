import { afterEach, describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { buildSuggestPayload } from "@/lib/ai/suggest-payload";
import { processStream } from "@/lib/ai/suggestion-stream";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { useAISuggestions } from "./useAISuggestions";
import type { Deck } from "@/lib/deck/types";
import type { DeckStats, BracketScore } from "@/lib/deck/analysis-types";
import { aDeckStats } from "@/lib/deck/testing/bracket-decks";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";

/** What the hook loads on a press. */
interface AnalysisCode {
  readonly buildSuggestPayload: typeof buildSuggestPayload;
  readonly processStream: typeof processStream;
}

function makeDeck(): Deck {
  return aDeck({
    name: "Test",
    commander: aDeckCard({
      id: "c1",
      name: "Atraxa",
      colorIdentity: ["W", "U", "B", "G"],
    }),
    targetBracket: 2,
  });
}

function makeStats(): DeckStats {
  return {
    total: 0,
    creatures: 0,
    lands: 0,
    ramp: 0,
    draw: 0,
    removal: 0,
    boardWipes: 0,
    avgCmc: 0,
    gameChangersCount: 0,
    gameChangersList: [],
    themes: [],
  } as unknown as DeckStats;
}

function makeBracketScore(): BracketScore {
  return {
    overall: 2,
    dimensions: { ramp: 0, draw: 0, removal: 0, winSpeed: 0, avgCmc: 0 },
    gameChangers: 0,
    twoCardInfiniteCombos: 0,
    warnings: [],
  };
}

describe("useAISuggestions", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("starts with null result and not loading", () => {
    const { result } = renderHook(() => useAISuggestions());
    expect(result.current.result).toBeNull();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it("exposes analyze and invalidateCache functions", () => {
    const { result } = renderHook(() => useAISuggestions());
    expect(typeof result.current.analyze).toBe("function");
    expect(typeof result.current.invalidateCache).toBe("function");
  });

  it("sets loading state while analyzing", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => new Promise(() => {}))
    );

    const { result } = renderHook(() => useAISuggestions());
    const deck = makeDeck();
    const stats = makeStats();

    act(() => {
      void result.current.analyze(deck, stats, null);
    });

    expect(result.current.isLoading).toBe(true);
    vi.unstubAllGlobals();
  });

  it("sets error when fetch fails", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
      })
    );

    const { result } = renderHook(() => useAISuggestions());
    const deck = makeDeck();
    const stats = makeStats();

    await act(async () => {
      await result.current.analyze(deck, stats, null);
    });

    expect(result.current.error).toContain("500");
    expect(result.current.isLoading).toBe(false);
    expect(result.current.denial).toBeNull();
    vi.unstubAllGlobals();
  });

  it("exposes why the server refused the analysis when AI is paused for the month", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: "AI is paused until the monthly budget resets",
            code: "ai_spend_ceiling_reached",
            resetsAt: "2026-12-01T00:00:00.000Z",
          },
          { status: 503 }
        )
      )
    );

    const { result } = renderHook(() => useAISuggestions());
    await act(async () => {
      await result.current.analyze(makeDeck(), makeStats(), null);
    });

    expect(result.current.denial).toEqual({
      code: "ai_spend_ceiling_reached",
      resetsAt: new Date("2026-12-01T00:00:00.000Z"),
    });
    expect(result.current.result).toBeNull();
    expect(result.current.isLoading).toBe(false);
    vi.unstubAllGlobals();
  });

  it("says an account is needed when the server refuses a signed-out player", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ error: "Unauthorized" }, { status: 401 })
        )
    );

    const { result } = renderHook(() => useAISuggestions());
    await act(async () => {
      await result.current.analyze(makeDeck(), makeStats(), null);
    });

    expect(result.current.denial).toEqual({ code: "sign_in_required" });
    expect(result.current.result).toBeNull();
    expect(result.current.isLoading).toBe(false);
    vi.unstubAllGlobals();
  });

  it("identifies the owned deck when requesting AI suggestions", async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('{"type":"done"}\n'));
        controller.close();
      },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body }));

    const { result } = renderHook(() => useAISuggestions());
    await act(async () => {
      await result.current.analyze(makeDeck(), makeStats(), null);
    });

    const request = vi.mocked(global.fetch).mock.calls[0]?.[1];
    expect(JSON.parse(String(request?.body))).toMatchObject({
      deckId: "deck-1",
    });
    vi.unstubAllGlobals();
  });

  it("includes the player's deck brief in the suggestion request", async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(encoder.encode('{"type":"done"}\n'));
        controller.close();
      },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body }));

    const { result } = renderHook(() => useAISuggestions());
    await act(async () => {
      await result.current.analyze(makeDeck(), makeStats(), null, {
        brief: {
          theme: "Artifacts",
          playPattern: "Incremental value",
          dislikes: "Extra turns",
        },
      });
    });

    const request = vi.mocked(global.fetch).mock.calls[0]?.[1];
    expect(JSON.parse(String(request?.body))).toMatchObject({
      brief: {
        theme: "Artifacts",
        playPattern: "Incremental value",
        dislikes: "Extra turns",
      },
    });
    vi.unstubAllGlobals();
  });

  it("invalidateCache allows re-fetching same hash", async () => {
    const makeStream = (lines: string[]) => {
      const encoder = new TextEncoder();
      return new ReadableStream({
        start(controller) {
          for (const line of lines) {
            controller.enqueue(encoder.encode(line + "\n"));
          }
          controller.close();
        },
      });
    };

    const doneEvent = JSON.stringify({ type: "done" });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        body: makeStream([doneEvent]),
      })
    );

    const { result } = renderHook(() => useAISuggestions());
    const deck = makeDeck();
    const stats = makeStats();
    const bracket = makeBracketScore();

    await act(async () => {
      await result.current.analyze(deck, stats, bracket);
    });

    // invalidate and call again — should fetch again
    act(() => {
      result.current.invalidateCache();
    });

    vi.mocked(global.fetch).mockResolvedValueOnce({
      ok: true,
      body: makeStream([doneEvent]),
    } as never);

    await act(async () => {
      await result.current.analyze(deck, stats, bracket);
    });

    expect(vi.mocked(global.fetch)).toHaveBeenCalledTimes(2);
    vi.unstubAllGlobals();
  });

  describe("characterization: one analysis after another", () => {
    /** An assistant that answers every request with one line, and the bodies it was sent. */
    function stubAssistant(): () => readonly unknown[] {
      const fetchMock = vi.fn(
        async (_input: RequestInfo | URL, _init?: RequestInit) =>
          new Response(
            '{"type":"analysis","content":"More ramp.","provider":"mock"}\n{"type":"done"}\n'
          )
      );
      vi.stubGlobal("fetch", fetchMock);
      return () =>
        fetchMock.mock.calls.map(([, init]): unknown =>
          JSON.parse(String(init?.body))
        );
    }

    /** A deck whose cards read as a Tokens deck. */
    const TOKENS_DECK = aDeck({
      commander: aDeckCard({ id: "c1", name: "Atraxa" }),
      cards: ["Anointed Procession", "Doubling Season"].map((name) =>
        aDeckCard({ id: name, name })
      ),
    });

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it("keeps the answer of an unchanged deck without asking again", async () => {
      const sent = stubAssistant();
      const { result } = renderHook(() => useAISuggestions());
      await act(() => result.current.analyze(TOKENS_DECK, aDeckStats(), null));

      await act(() => result.current.analyze(TOKENS_DECK, aDeckStats(), null));

      expect(sent()).toHaveLength(1);
      expect(result.current.result?.analysis).toBe("More ramp.");
    });

    it("shows the archetype it sends: the one it finds, then the one the player picks", async () => {
      const sent = stubAssistant();
      const { result } = renderHook(() => useAISuggestions());
      await act(() => result.current.analyze(TOKENS_DECK, aDeckStats(), null));
      expect(result.current.detectedArchetype).toBe("Tokens");

      await act(() =>
        result.current.analyze(TOKENS_DECK, aDeckStats(), null, {
          archetypeOverride: "Aristocrats",
        })
      );

      expect(result.current.detectedArchetype).toBe("Aristocrats");
      expect(sent()).toEqual([
        expect.objectContaining({ archetype: "Tokens" }),
        expect.objectContaining({ archetype: "Aristocrats" }),
      ]);
    });
  });

  it("sends nothing while the analysis code cannot load, and analyses on the next press", async () => {
    const fetchMock = vi.fn(async () => new Response('{"type":"done"}\n'));
    vi.stubGlobal("fetch", fetchMock);
    const code = controlledImport<AnalysisCode>();
    const { result } = renderHook(() => useAISuggestions(code.importCode));

    act(() => {
      void result.current.analyze(makeDeck(), makeStats(), null);
    });
    expect(result.current.isLoading).toBe(true);
    await act(async () => code.calls[0].reject(aChunkLoadError()));

    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBe("Loading chunk 4414 failed.");
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => {
      void result.current.analyze(makeDeck(), makeStats(), null);
    });
    await act(async () =>
      code.calls[1].resolve({ buildSuggestPayload, processStream })
    );
    await waitFor(() => expect(result.current.isLoading).toBe(false));

    expect(result.current.error).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
