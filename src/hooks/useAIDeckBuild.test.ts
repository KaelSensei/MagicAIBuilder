import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { aiCallDenialBody } from "@/lib/ai/usage/denial";
import { logger } from "@/lib/logger";
import { useAIDeckBuild, countCopies } from "./useAIDeckBuild";
import type { AIDeckBuildParams, BuildResult } from "./useAIDeckBuild";

function makeStream(lines: string[]) {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const line of lines) {
        controller.enqueue(encoder.encode(line + "\n"));
      }
      controller.close();
    },
  });
}

/**
 * A body that sends `lines`, then breaks when asked for more, as a connection
 * dropped after the server answered does: the reader rejects with the
 * browser's network `TypeError`.
 */
function makeDroppedStream(lines: readonly string[]) {
  return new ReadableStream<Uint8Array>({
    start(controller) {
      controller.enqueue(
        new TextEncoder().encode(lines.map((line) => `${line}\n`).join(""))
      );
    },
    pull(controller) {
      controller.error(new TypeError("network error"));
    },
  });
}

describe("useAIDeckBuild", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    // A failed build logs its raw error; these tests read the state.
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  });

  it("starts with empty state", () => {
    const { result } = renderHook(() => useAIDeckBuild());
    expect(result.current.state.isLoading).toBe(false);
    expect(result.current.state.failure).toBeNull();
    expect(result.current.state.cards).toHaveLength(0);
    expect(result.current.state.commander).toBeNull();
  });

  it("exposes build and reset functions", () => {
    const { result } = renderHook(() => useAIDeckBuild());
    expect(typeof result.current.build).toBe("function");
    expect(typeof result.current.reset).toBe("function");
  });

  it("reset clears state", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() => new Promise(() => {}))
    );

    const { result } = renderHook(() => useAIDeckBuild());

    act(() => {
      void result.current.build({
        colors: ["W", "U"],
        strategy: "control",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(result.current.state.isLoading).toBe(true);

    act(() => { result.current.reset(); });
    expect(result.current.state.isLoading).toBe(false);
    expect(result.current.state.cards).toHaveLength(0);
    vi.unstubAllGlobals();
  });

  it("keeps a build the server answered with 500 as failed", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: false, status: 500 })
    );

    const { result } = renderHook(() => useAIDeckBuild());

    await act(async () => {
      await result.current.build({
        colors: ["G"],
        strategy: "ramp",
        bracket: 1,
        commanderName: null,
        budget: null,
      });
    });

    expect(result.current.state.failure).toBe("failed");
    expect(result.current.state.isLoading).toBe(false);
    expect(result.current.state.denial).toBeNull();
    vi.unstubAllGlobals();
  });

  it("exposes why the server refused the build when the month's allowance is used up", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json(
          {
            error: "Monthly AI allowance used up",
            code: "allowance_exhausted",
            route: "build",
            limit: 10,
            resetsAt: "2026-12-01T00:00:00.000Z",
          },
          { status: 429 }
        )
      )
    );

    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["G"],
        strategy: "ramp",
        bracket: 1,
        commanderName: null,
        budget: null,
      });
    });

    expect(built).toBeNull();
    expect(result.current.state.isLoading).toBe(false);
    expect(result.current.state.denial).toEqual({
      code: "allowance_exhausted",
      route: "build",
      limit: 10,
      resetsAt: new Date("2026-12-01T00:00:00.000Z"),
    });

    act(() => {
      result.current.reset();
    });
    expect(result.current.state.denial).toBeNull();
    vi.unstubAllGlobals();
  });

  it("keeps the step of the stream's last status event, not its English line", async () => {
    const events = [
      JSON.stringify({
        type: "status",
        step: "consulting",
        message: "Consulting the AI oracle…",
      }),
      JSON.stringify({ type: "commander", name: "Atraxa" }),
      JSON.stringify({ type: "done" }),
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        body: makeStream(events),
      })
    );

    const { result } = renderHook(() => useAIDeckBuild());

    await act(async () => {
      await result.current.build({
        colors: ["W", "U", "B", "G"],
        strategy: "proliferate",
        bracket: 2,
        commanderName: "Atraxa",
        budget: null,
      });
    });

    expect(result.current.state.commander).toBe("Atraxa");
    expect(result.current.state.step).toBe("consulting");
    expect(result.current.state.isLoading).toBe(false);
    vi.unstubAllGlobals();
  });

  it("processes card events from stream", async () => {
    const events = [
      JSON.stringify({ type: "card", name: "Sol Ring", category: "ramp" }),
      JSON.stringify({ type: "card", name: "Counterspell", category: "removal" }),
      JSON.stringify({ type: "card", name: "Lightning Bolt", category: "removal" }),
      JSON.stringify({ type: "card", name: "Island", category: "land" }),
      JSON.stringify({ type: "card", name: "Forest", category: "land" }),
      JSON.stringify({ type: "done" }),
    ];

    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        body: makeStream(events),
      })
    );

    const { result } = renderHook(() => useAIDeckBuild());

    await act(async () => {
      await result.current.build({
        colors: ["U", "G"],
        strategy: "simic",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(result.current.state.cards.length).toBeGreaterThan(0);
    vi.unstubAllGlobals();
  });

  it("returns the commander with the result instead of only the card list", async () => {
    const events = [
      JSON.stringify({ type: "commander", name: "Muldrotha, the Gravetide" }),
      JSON.stringify({ type: "card", name: "Sol Ring", category: "ramp", quantity: 1 }),
      JSON.stringify({ type: "done", totalCards: 1, source: "ai" }),
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body: makeStream(events) }));

    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["U", "B", "G"],
        strategy: "graveyard",
        bracket: 3,
        commanderName: null,
        budget: null,
      });
    });

    expect(built).not.toBeNull();
    expect(built!.commander).toBe("Muldrotha, the Gravetide");
    expect(built!.source).toBe("ai");
    vi.unstubAllGlobals();
  });

  it("keeps card quantities so basics are not collapsed to singletons", async () => {
    const events = [
      JSON.stringify({ type: "card", name: "Island", category: "land", quantity: 12 }),
      JSON.stringify({ type: "card", name: "Sol Ring", category: "ramp", quantity: 1 }),
      JSON.stringify({ type: "done", totalCards: 13, source: "ai" }),
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body: makeStream(events) }));

    const { result } = renderHook(() => useAIDeckBuild());
    await act(async () => {
      await result.current.build({
        colors: ["U"],
        strategy: "control",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(countCopies(result.current.state.cards)).toBe(13);
    expect(result.current.state.totalCards).toBe(13);
    vi.unstubAllGlobals();
  });

  it("defaults a missing quantity to one copy", async () => {
    const events = [
      JSON.stringify({ type: "card", name: "Sol Ring", category: "ramp" }),
      JSON.stringify({ type: "done", totalCards: 1, source: "ai" }),
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body: makeStream(events) }));

    const { result } = renderHook(() => useAIDeckBuild());
    await act(async () => {
      await result.current.build({
        colors: ["W"],
        strategy: "aggro",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(result.current.state.cards[0]?.quantity).toBe(1);
    vi.unstubAllGlobals();
  });

  it("reports demo mode so the UI can warn the user", async () => {
    const events = [
      JSON.stringify({ type: "card", name: "Sol Ring", category: "ramp", quantity: 1 }),
      JSON.stringify({ type: "done", totalCards: 1, source: "demo" }),
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body: makeStream(events) }));

    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["R"],
        strategy: "aggro",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(built!.source).toBe("demo");
    expect(result.current.state.source).toBe("demo");
    vi.unstubAllGlobals();
  });

  it("returns the card-data corrections carried by the done event", async () => {
    const corrections = [
      {
        action: "removed",
        name: "Lightning Bolt",
        quantity: 1,
        reason: "outside_color_identity",
      },
      { action: "added", name: "Island", quantity: 1, reason: "fill_to_size" },
    ];
    const events = [
      JSON.stringify({
        type: "card",
        name: "Island",
        category: "land",
        quantity: 99,
      }),
      JSON.stringify({
        type: "done",
        totalCards: 99,
        source: "ai",
        corrections,
      }),
    ];
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, body: makeStream(events) })
    );

    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["U"],
        strategy: "control",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(built).toEqual(expect.objectContaining({ corrections }));
    vi.unstubAllGlobals();
  });

  it("errors when the stream is cut short instead of importing a partial deck", async () => {
    const events = [
      JSON.stringify({ type: "commander", name: "Atraxa, Praetors' Voice" }),
      JSON.stringify({ type: "card", name: "Sol Ring", category: "ramp", quantity: 1 }),
      // no "done" event — the platform killed the function mid-stream
    ];
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body: makeStream(events) }));

    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["W", "U", "B", "G"],
        strategy: "midrange",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(built).toBeNull();
    expect(result.current.state.failure).toBe("failed");
    expect(result.current.state.isLoading).toBe(false);
    vi.unstubAllGlobals();
  });

  it("completes the build when the done event has no line break after it", async () => {
    const encoder = new TextEncoder();
    const body = new ReadableStream({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            JSON.stringify({
              type: "card",
              name: "Sol Ring",
              category: "ramp",
              quantity: 1,
            }) + "\n"
          )
        );
        // A relay that trims the body can drop the final line break.
        controller.enqueue(
          encoder.encode(JSON.stringify({ type: "done", totalCards: 1 }))
        );
        controller.close();
      },
    });
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, body }));

    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["R"],
        strategy: "aggro",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });

    expect(result.current.state.failure).toBeNull();
    expect(built).toEqual(
      expect.objectContaining({
        source: "ai",
        cards: [{ name: "Sol Ring", category: "ramp", quantity: 1 }],
      })
    );
    vi.unstubAllGlobals();
  });
});

describe("useAIDeckBuild with lines outside the build event contract", () => {
  const SOL_RING = {
    type: "card",
    name: "Sol Ring",
    category: "ramp",
    quantity: 1,
  };
  const DONE = { type: "done", totalCards: 1, source: "ai" };

  beforeEach(() => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Streams `lines` as the build response body and runs one build. */
  async function buildFrom(lines: readonly string[]) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, body: makeStream([...lines]) })
    );
    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["U"],
        strategy: "control",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });
    vi.unstubAllGlobals();
    return { state: result.current.state, built };
  }

  it("ignores blank lines, lines that are not JSON and events of an unknown type", async () => {
    const { state, built } = await buildFrom([
      "",
      "   ",
      "not json",
      JSON.stringify({ type: "progress", percent: 50 }),
      JSON.stringify(SOL_RING),
      JSON.stringify(DONE),
    ]);

    expect(state.failure).toBeNull();
    expect(built).toEqual(
      expect.objectContaining({
        cards: [{ name: "Sol Ring", category: "ramp", quantity: 1 }],
      })
    );
  });

  it("skips a card event whose name is not text instead of adding it to the deck", async () => {
    const { built } = await buildFrom([
      JSON.stringify({ type: "card", name: 42, category: "ramp", quantity: 1 }),
      JSON.stringify(SOL_RING),
      JSON.stringify(DONE),
    ]);

    expect(built).toEqual(
      expect.objectContaining({
        cards: [{ name: "Sol Ring", category: "ramp", quantity: 1 }],
      })
    );
  });

  it.each(["thinking", "consulting", "building"])(
    "keeps the known step %s",
    async (step) => {
      const { state } = await buildFrom([
        JSON.stringify({ type: "status", step }),
        JSON.stringify(SOL_RING),
        JSON.stringify(DONE),
      ]);

      expect(state.step).toBe(step);
    }
  );

  it.each([
    ["names no step", { type: "status" }],
    [
      "carries only an English line, as a server from before steps does",
      { type: "status", message: "Choosing the lands..." },
    ],
    [
      "names a step this client does not know",
      { type: "status", step: "polishing", message: "Polishing the list…" },
    ],
  ])(
    "skips a status event that %s, keeping the last known step",
    async (_case, event) => {
      const { state } = await buildFrom([
        JSON.stringify({ type: "status", step: "consulting" }),
        JSON.stringify(event),
        JSON.stringify(SOL_RING),
        JSON.stringify(DONE),
      ]);

      expect(state.step).toBe("consulting");
    }
  );

  it("reports a stream whose only error event has no message as ended early", async () => {
    const { state, built } = await buildFrom([
      JSON.stringify(SOL_RING),
      JSON.stringify({ type: "error" }),
    ]);

    expect(built).toBeNull();
    expect(state.failure).toBe("failed");
  });

  it("keeps only the corrections that name a card, a count and a reason it can show", async () => {
    const preview = {
      action: "removed",
      name: "Unreleased Dragon",
      quantity: 1,
      reason: "preview",
      releasesOn: "2026-12-04",
    };
    const fill = {
      action: "added",
      name: "Island",
      quantity: 2,
      reason: "fill_to_size",
    };
    const { built } = await buildFrom([
      JSON.stringify(SOL_RING),
      JSON.stringify({
        ...DONE,
        corrections: [
          preview,
          { action: "removed", name: "Opt", quantity: 1, reason: "too_spicy" },
          { action: "removed", name: "Opt", quantity: "1", reason: "banned" },
          { action: "removed", name: "Opt", quantity: 1, reason: "preview" },
          { action: "swapped", name: "Opt", quantity: 1, reason: "banned" },
          { action: "added", name: "Island", quantity: 1, reason: "banned" },
          "Opt",
          fill,
        ],
      }),
    ]);

    expect(built).toEqual(
      expect.objectContaining({ corrections: [preview, fill] })
    );
  });

  it("keeps a Game Changer removal that names its bracket and the bracket's limit", async () => {
    const overLimit = {
      action: "removed",
      name: "Rhystic Study",
      quantity: 1,
      reason: "game_changer",
      bracket: 2,
      limit: 0,
    };
    const { built } = await buildFrom([
      JSON.stringify(SOL_RING),
      JSON.stringify({
        ...DONE,
        corrections: [
          overLimit,
          { ...overLimit, name: "Cyclonic Rift", bracket: 6 },
          { ...overLimit, name: "Force of Will", limit: "0" },
          { ...overLimit, name: "Mana Drain", bracket: undefined },
        ],
      }),
    ]);

    expect(built).toEqual(
      expect.objectContaining({ corrections: [overLimit] })
    );
  });

  it.each([
    {
      length: "a usual",
      outcome: "as written",
      name: "Talrand's Invocation",
      shown: "Talrand's Invocation",
    },
    {
      length: "a 5,000-character",
      outcome: "cut to 80 characters and …",
      name: "A".repeat(5_000),
      shown: `${"A".repeat(80)}…`,
    },
  ])(
    "gives the wizard a correction under $length card name $outcome",
    async ({ name, shown }) => {
      const { built } = await buildFrom([
        JSON.stringify(SOL_RING),
        JSON.stringify({
          ...DONE,
          corrections: [
            { action: "removed", name, quantity: 1, reason: "unknown_card" },
          ],
        }),
      ]);

      expect(built).toEqual(
        expect.objectContaining({
          corrections: [
            {
              action: "removed",
              name: shown,
              quantity: 1,
              reason: "unknown_card",
            },
          ],
        })
      );
    }
  );

  it("completes the build with fallbacks when the done event's fields cannot be read", async () => {
    const { state, built } = await buildFrom([
      JSON.stringify({ ...SOL_RING, quantity: 3 }),
      JSON.stringify({
        type: "done",
        totalCards: "3",
        source: "beta",
        corrections: "none",
      }),
    ]);

    expect(state.failure).toBeNull();
    expect(state.totalCards).toBe(3);
    expect(built).toEqual(
      expect.objectContaining({ source: "ai", corrections: [] })
    );
  });

  it("skips a rejected event's rule with no code, an unknown code or a value of the wrong kind, and still rejects the build", async () => {
    const banned = { code: "banned", params: { card: "Mana Crypt" } };
    const tooMany = { code: "too_many_cards", params: { count: 2 } };
    const { state, built } = await buildFrom([
      JSON.stringify({
        type: "rejected",
        rules: [
          banned,
          { params: { card: "Opt" } },
          { code: "too_spicy", params: {} },
          { code: "banned", params: { card: 42 } },
          { code: "banned" },
          { code: "too_many_cards", params: { count: "2" } },
          { code: "preview", params: { card: "Opt", releasesOn: "soon" } },
          "Mana Crypt is banned in Commander.",
          tooMany,
        ],
      }),
    ]);

    expect(state.failure).toBeNull();
    expect(built).toEqual(
      expect.objectContaining({
        cards: [],
        verdict: { status: "rejected", rules: [banned, tooMany] },
      })
    );
  });

  it("keeps the first 80 characters of a card name in a rejected rule", async () => {
    const { built } = await buildFrom([
      JSON.stringify({
        type: "rejected",
        rules: [
          { code: "unknown_commander", params: { card: "A".repeat(500) } },
        ],
      }),
    ]);

    expect(built).toEqual(
      expect.objectContaining({
        verdict: {
          status: "rejected",
          rules: [
            {
              code: "unknown_commander",
              params: { card: `${"A".repeat(80)}…` },
            },
          ],
        },
      })
    );
  });
});

/**
 * A failed build is kept as its kind (`lib/ai/build-failure.ts`) and the raw
 * error goes to the log; a cancelled one leaves neither (I-02).
 */
describe("useAIDeckBuild when the build does not finish", () => {
  const REQUEST: AIDeckBuildParams = {
    colors: ["U"],
    strategy: "control",
    bracket: 2,
    commanderName: null,
    budget: null,
  };

  beforeEach(() => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Runs one build against `fetch` and returns what it resolved to and the state after it. */
  async function buildWith(fetch: typeof globalThis.fetch) {
    vi.stubGlobal("fetch", fetch);
    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build(REQUEST);
    });
    return { state: result.current.state, built };
  }

  it("keeps a request the network lost as unreachable, and logs the browser's error as a warning", async () => {
    const lost = new TypeError("Failed to fetch");

    const { state, built } = await buildWith(vi.fn().mockRejectedValue(lost));

    expect(built).toBeNull();
    expect(state.failure).toBe("unreachable");
    expect(state.isLoading).toBe(false);
    expect(logger.warn).toHaveBeenCalledWith(
      "AI deck build failed",
      "useAIDeckBuild",
      expect.objectContaining({ cause: lost })
    );
  });

  it("keeps a stream the connection dropped after the server answered as failed, not unreachable", async () => {
    const body = makeDroppedStream([
      JSON.stringify({ type: "status", message: "Thinking…" }),
      JSON.stringify({ type: "commander", name: "Talrand, Sky Summoner" }),
    ]);

    const { state, built } = await buildWith(
      vi.fn().mockResolvedValue({ ok: true, body })
    );

    expect(built).toBeNull();
    expect(state.failure).toBe("failed");
    expect(state.isLoading).toBe(false);
  });

  it("keeps a TypeError the build's own code throws after the answer as failed", async () => {
    const bug = new TypeError(
      "Cannot read properties of undefined (reading 'read')"
    );
    const body = {
      getReader() {
        throw bug;
      },
    };

    const { state, built } = await buildWith(
      vi.fn().mockResolvedValue({ ok: true, body })
    );

    expect(built).toBeNull();
    expect(state.failure).toBe("failed");
    expect(logger.error).toHaveBeenCalledWith(
      "AI deck build failed",
      "useAIDeckBuild",
      bug
    );
  });

  it.each([
    [401, "signed-out"],
    [429, "rate-limited"],
  ])("keeps a %i refusal without a denial as %s", async (status, failure) => {
    const refusal = Response.json({ error: "Refused" }, { status });

    const { state, built } = await buildWith(
      vi.fn().mockResolvedValue(refusal)
    );

    expect(built).toBeNull();
    expect(state.failure).toBe(failure);
    expect(state.denial).toBeNull();
  });

  it("keeps the stream's error event as a failed build, whatever its text", async () => {
    const body = makeStream([
      JSON.stringify({ type: "status", message: "Thinking…" }),
      JSON.stringify({ type: "error", message: "Failed to fetch" }),
    ]);

    const { state, built } = await buildWith(
      vi.fn().mockResolvedValue({ ok: true, body })
    );

    expect(built).toBeNull();
    expect(state.failure).toBe("failed");
  });

  // `logger.error` also reports to Sentry (`lib/logger.ts`); a refusal the
  // product expects, a player offline, and a failure the route has already
  // reported are warnings.
  it.each([
    [
      "a request the network lost",
      () => vi.fn().mockRejectedValue(new TypeError("Failed to fetch")),
    ],
    [
      "an ended session (401)",
      () =>
        vi
          .fn()
          .mockResolvedValue(
            Response.json({ error: "Unauthorized" }, { status: 401 })
          ),
    ],
    [
      "the rate limit (429)",
      () =>
        vi
          .fn()
          .mockResolvedValue(
            Response.json({ error: "Too many requests." }, { status: 429 })
          ),
    ],
    [
      "a spent monthly allowance",
      () =>
        vi.fn().mockResolvedValue(
          Response.json(
            aiCallDenialBody({
              code: "allowance_exhausted",
              route: "build",
              limit: 5,
              resetsAt: new Date("2026-12-01T00:00:00.000Z"),
            }),
            { status: 429 }
          )
        ),
    ],
    [
      "the spend ceiling",
      () =>
        vi.fn().mockResolvedValue(
          Response.json(
            aiCallDenialBody({
              code: "ai_spend_ceiling_reached",
              resetsAt: new Date("2026-12-01T00:00:00.000Z"),
            }),
            { status: 503 }
          )
        ),
    ],
    [
      "the stream's error event, which the route has already reported",
      () =>
        vi.fn().mockResolvedValue({
          ok: true,
          body: makeStream([
            JSON.stringify({ type: "error", message: "AI deck build failed" }),
          ]),
        }),
    ],
  ])("logs %s once as a warning, never as an error", async (_case, fetch) => {
    await buildWith(fetch());

    expect(logger.warn).toHaveBeenCalledOnce();
    expect(logger.warn).toHaveBeenCalledWith(
      "AI deck build failed",
      "useAIDeckBuild",
      expect.any(Error)
    );
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("reports a build the server failed once as an error, with the refusal", async () => {
    const failed = Response.json({ error: "Internal error" }, { status: 500 });

    await buildWith(vi.fn().mockResolvedValue(failed));

    expect(logger.error).toHaveBeenCalledOnce();
    expect(logger.error).toHaveBeenCalledWith(
      "AI deck build failed",
      "useAIDeckBuild",
      expect.objectContaining({ status: 500 })
    );
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it("resolves a cancelled build to null without a failure or a log line", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        (_url: string, init: RequestInit) =>
          new Promise<Response>((_resolve, reject) => {
            init.signal?.addEventListener("abort", () =>
              reject(new DOMException("The build was cancelled", "AbortError"))
            );
          })
      )
    );
    const { result } = renderHook(() => useAIDeckBuild());

    let pending: Promise<BuildResult | null> = Promise.resolve(null);
    act(() => {
      pending = result.current.build(REQUEST);
    });
    act(() => {
      result.current.reset();
    });

    expect(await pending).toBeNull();
    expect(result.current.state.failure).toBeNull();
    expect(logger.error).not.toHaveBeenCalled();
  });
});

/**
 * The call that produced the list, as the done or rejected event names it (I-02 3.1): the hook
 * exposes its statement, and ignores a field it cannot read, as it does every field of "done".
 */
describe("useAIDeckBuild names the call that produced the list", () => {
  const SOL_RING = {
    type: "card",
    name: "Sol Ring",
    category: "ramp",
    quantity: 1,
  };
  const ANTHROPIC_CALL = {
    provider: "Anthropic",
    model: "claude-haiku-4-5",
    sampled: true,
  };
  const ANTHROPIC_STATEMENT = {
    kind: "stated",
    provider: "Anthropic",
    model: "claude-haiku-4-5",
    sameBrief: "not-reproducible",
  };

  beforeEach(() => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    vi.spyOn(logger, "warn").mockImplementation(() => undefined);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  /** Runs one build whose response streams `events`, one per line. */
  async function buildStreaming(events: readonly object[]) {
    const lines = events.map((event) => JSON.stringify(event));
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({ ok: true, body: makeStream(lines) })
    );
    const { result } = renderHook(() => useAIDeckBuild());
    let built: BuildResult | null = null;
    await act(async () => {
      built = await result.current.build({
        colors: ["U"],
        strategy: "control",
        bracket: 2,
        commanderName: null,
        budget: null,
      });
    });
    return { state: result.current.state, built };
  }

  it("exposes the provider and model a done event names, and that the same brief would not produce the same plan", async () => {
    const { state, built } = await buildStreaming([
      SOL_RING,
      {
        type: "done",
        totalCards: 1,
        source: "ai",
        reproduction: ANTHROPIC_CALL,
      },
    ]);

    expect(state.reproduction).toEqual(ANTHROPIC_STATEMENT);
    expect(built).toEqual(
      expect.objectContaining({ reproduction: ANTHROPIC_STATEMENT })
    );
  });

  /** Reproduction fields the hook cannot read, each with the words its test name shows. */
  const MALFORMED_CALLS: [string, unknown][] = [
    ["an incomplete call", { provider: "Anthropic" }],
    ["a sentence", "Anthropic, claude-haiku-4-5"],
    [
      "a name that is not text",
      { provider: 7, model: "claude-haiku-4-5", sampled: true },
    ],
    ["null", null],
  ];

  it.each(MALFORMED_CALLS)(
    "ignores a done event's reproduction field that is %s, and still completes the build",
    async (_kind, reproduction) => {
      const { state, built } = await buildStreaming([
        SOL_RING,
        { type: "done", totalCards: 1, source: "ai", reproduction },
      ]);

      expect(state.failure).toBeNull();
      expect(state.reproduction).toBeNull();
      expect(built).toEqual(
        expect.objectContaining({
          cards: [{ name: "Sol Ring", category: "ramp", quantity: 1 }],
          reproduction: null,
        })
      );
    }
  );

  it("exposes the provider and model a rejected event names, with the rejected verdict", async () => {
    const banned = { code: "banned", params: { card: "Mana Crypt" } };
    const { state, built } = await buildStreaming([
      { type: "rejected", rules: [banned], reproduction: ANTHROPIC_CALL },
    ]);

    expect(state.reproduction).toEqual(ANTHROPIC_STATEMENT);
    expect(built).toEqual(
      expect.objectContaining({
        verdict: { status: "rejected", rules: [banned] },
        reproduction: ANTHROPIC_STATEMENT,
      })
    );
  });

  it.each(MALFORMED_CALLS)(
    "ignores a rejected event's reproduction field that is %s, and still shows the rejection",
    async (_kind, reproduction) => {
      const banned = { code: "banned", params: { card: "Mana Crypt" } };
      const { state, built } = await buildStreaming([
        { type: "rejected", rules: [banned], reproduction },
      ]);

      expect(state.failure).toBeNull();
      expect(state.reproduction).toBeNull();
      expect(built).toEqual(
        expect.objectContaining({
          verdict: { status: "rejected", rules: [banned] },
          reproduction: null,
        })
      );
    }
  );
});
