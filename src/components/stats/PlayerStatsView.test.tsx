/**
 * The `/stats` page body (I-60 slice 2, requirements 1.2, 2.1 to 2.4, 3.4,
 * 3.5): captioned tables with a denominator on every figure, links to the
 * decks behind each row, the year picker, the choice of all decks (3.1) and a
 * failed load.
 *
 * Sociable: the report comes from the real counting (`buildPlayerStatsReport`
 * over slice 1's `countPlayerStats`); only the network boundary (`fetch`) is
 * stubbed where the browser reads the route.
 */
import { act, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PlayerStatsDeck } from "@/lib/deck/player-stats";
import {
  buildAllDecksReport,
  buildPlayerStatsReport,
  type AllDecksStatsReport,
  type PlayerStatsReport,
} from "@/lib/deck/player-stats-report";
import { renderWithProviders } from "@/test/render";
import { PlayerStatsView } from "./PlayerStatsView";

const IN_2026 = new Date("2026-03-01T10:00:00.000Z");

/** One Commander deck created in 2026, green when asked. */
function aStatsDeck(index: number, green: boolean): PlayerStatsDeck {
  return {
    deckId: `deck-${index}`,
    format: "commander",
    commanders: [`Commander ${index}`],
    colorIdentity: green ? ["G"] : ["B"],
    computedBracket: 2,
    targetBracket: 3,
    mainCards: [{ name: "Sol Ring", typeLine: "Artifact" }],
    createdAt: IN_2026,
    updatedAt: new Date("2026-05-01T10:00:00.000Z"),
    snapshotDates: [],
  };
}

/** Twelve Commander decks in 2026, the first seven of them green. */
function twelveDecksSevenGreen(year = 2026): PlayerStatsReport {
  const rows = Array.from({ length: 12 }, (_, index) =>
    aStatsDeck(index, index < 7)
  );
  return buildPlayerStatsReport({
    year,
    years: [2026, 2025],
    decks: rows.map((row) => ({ id: row.deckId, name: `Deck ${row.deckId}` })),
    rows,
  });
}

/** The report over all decks of a player who has these, as the route answers it. */
function allDecksReportOf(
  rows: readonly PlayerStatsDeck[]
): AllDecksStatsReport {
  return buildAllDecksReport({
    years: [2026, 2025],
    decks: rows.map((row) => ({ id: row.deckId, name: `Deck ${row.deckId}` })),
    rows,
  });
}

/** The same twelve decks, counted whatever their year. */
function twelveDecksOfAllYears(): AllDecksStatsReport {
  return allDecksReportOf(
    Array.from({ length: 12 }, (_, index) => aStatsDeck(index, index < 7))
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("PlayerStatsView", () => {
  // I-113 slice 2.
  it("leads from the colour identities to the deck projects", () => {
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />
    );

    const identities = screen
      .getByRole("table", { name: "Colour identities" })
      .closest("section");
    expect(identities).not.toBeNull();
    expect(
      screen.getByRole("link", { name: "See what is left, in a deck project" })
    ).toHaveAttribute("href", "/projects");
    expect(identities).toContainElement(
      screen.getByRole("link", { name: "See what is left, in a deck project" })
    );
  });

  it("the colours table shows 7 of 12 and links the 7 decks", () => {
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />
    );

    const table = screen.getByRole("table", {
      name: "Colours in your Commander decks",
    });
    const green = within(table).getByRole("row", { name: /^Green/ });
    expect(within(green).getByText("7 of 12 decks")).toBeVisible();
    const links = within(green).getAllByRole("link");
    expect(links).toHaveLength(7);
    expect(links[0]).toHaveAccessibleName("Deck deck-0");
    expect(links[0]).toHaveAttribute("href", "/builder/deck-0");
  });

  it("shows every section as a captioned table, and changed decks as a floor", () => {
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />
    );

    const captions = screen
      .getAllByRole("table")
      .map((table) => table.querySelector("caption")?.textContent);
    expect(captions).toEqual([
      "Colours in your Commander decks",
      "Colour identities",
      "Commanders and partner pairs",
      "The ten cards you use most",
      "Cards shared across decks",
      "Brackets",
      "Decks added and changed",
      "Active decks per format",
    ]);
    const activity = screen.getByRole("table", {
      name: "Decks added and changed",
    });
    expect(
      within(activity).getByRole("row", { name: /^Changed/ })
    ).toHaveTextContent("at least 12 of 12 decks");
    expect(screen.getByText(/do not check two-card combos/)).toBeVisible();
  });

  it("asks the route for the year the player picks", async () => {
    const fetchStats = vi.fn(async () =>
      Response.json(twelveDecksSevenGreen(2025))
    );
    vi.stubGlobal("fetch", fetchStats);
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />
    );

    await userEvent.selectOptions(screen.getByLabelText("Year"), "2025");

    await waitFor(() =>
      expect(fetchStats).toHaveBeenCalledWith(
        "/api/user/stats?year=2025",
        expect.objectContaining({ signal: expect.any(AbortSignal) })
      )
    );
    expect(
      await screen.findByRole("heading", { name: "Your decks in 2025" })
    ).toBeVisible();
  });

  it("starts on the year's active decks and, under all decks, says what is counted and hides the year's figures", async () => {
    const fetchStats = vi.fn(async () =>
      Response.json(twelveDecksOfAllYears())
    );
    vi.stubGlobal("fetch", fetchStats);
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />
    );
    const choice = screen.getByRole("group", { name: "Decks counted" });
    expect(
      within(choice).getByRole("button", { name: "Active decks" })
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByText("New this year")).toHaveLength(12);

    await userEvent.click(
      within(choice).getByRole("button", { name: "All decks" })
    );

    expect(
      await screen.findByRole("table", { name: "Decks per format" })
    ).toBeVisible();
    expect(fetchStats).toHaveBeenCalledWith(
      "/api/user/stats?scope=all",
      expect.objectContaining({ signal: expect.any(AbortSignal) })
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "All your decks" })
    ).toBeVisible();
    expect(
      screen.getByText(/every deck you have, whenever you created/)
    ).toBeVisible();
    expect(
      screen.queryByRole("table", { name: "Decks added and changed" })
    ).toBeNull();
    expect(screen.queryByText("New this year")).toBeNull();
    expect(screen.queryByLabelText("Year")).toBeNull();
  });

  it("goes back to the year picked before all decks without reading it again", async () => {
    const fetchStats = vi.fn(async () =>
      Response.json(twelveDecksOfAllYears())
    );
    vi.stubGlobal("fetch", fetchStats);
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />
    );

    await userEvent.click(screen.getByRole("button", { name: "All decks" }));
    await screen.findByRole("table", { name: "Decks per format" });
    await userEvent.click(screen.getByRole("button", { name: "Active decks" }));

    expect(
      screen.getByRole("heading", { level: 1, name: "Your decks in 2026" })
    ).toBeVisible();
    expect(screen.getByLabelText("Year")).toHaveValue("2026");
    expect(
      screen.getByRole("table", { name: "Decks added and changed" })
    ).toBeVisible();
    expect(fetchStats).toHaveBeenCalledTimes(1);
  });

  it("shows all decks in French", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(twelveDecksOfAllYears()))
    );
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />,
      { locale: "fr" }
    );

    await userEvent.click(
      within(screen.getByRole("group", { name: "Decks comptés" })).getByRole(
        "button",
        { name: "Tous les decks" }
      )
    );

    expect(
      await screen.findByRole("table", { name: "Decks par format" })
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { level: 1, name: "Tous vos decks" })
    ).toBeVisible();
    expect(
      screen.queryByRole("table", { name: "Decks ajoutés et modifiés" })
    ).toBeNull();
    expect(screen.queryByText("Nouveau cette année")).toBeNull();
  });

  it.each([
    {
      locale: "en",
      all: "All decks",
      empty: /^You have no deck to count yet\./,
    },
    {
      locale: "fr",
      all: "Tous les decks",
      empty: /^Vous n’avez encore aucun deck à compter\./,
    },
  ] as const)(
    "tells an account with no deck so under all decks ($locale)",
    async ({ locale, all, empty }) => {
      vi.stubGlobal(
        "fetch",
        vi.fn(async () => Response.json(allDecksReportOf([])))
      );
      renderWithProviders(
        <PlayerStatsView
          initialReport={buildPlayerStatsReport({
            year: 2026,
            years: [2026],
            decks: [],
            rows: [],
          })}
          initialYear={2026}
        />,
        { locale }
      );

      await userEvent.click(screen.getByRole("button", { name: all }));

      expect(await screen.findByText(empty)).toBeVisible();
      expect(screen.queryByRole("table")).toBeNull();
    }
  );

  it("keeps the formats table and says why the card figures are missing when no deck is a Commander deck", async () => {
    const modern: PlayerStatsDeck = {
      ...aStatsDeck(0, true),
      format: "modern",
      commanders: [],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => Response.json(allDecksReportOf([modern])))
    );
    renderWithProviders(
      <PlayerStatsView
        initialReport={twelveDecksSevenGreen()}
        initialYear={2026}
      />
    );

    await userEvent.click(screen.getByRole("button", { name: "All decks" }));

    expect(
      await screen.findByText(/^You have no Commander deck/)
    ).toBeVisible();
    expect(screen.getAllByRole("table")).toHaveLength(1);
  });

  it("shows a catalogue message and a retry when the statistics fail to load", async () => {
    const fetchStats = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 500 }))
      .mockResolvedValueOnce(Response.json(twelveDecksSevenGreen()));
    vi.stubGlobal("fetch", fetchStats);
    renderWithProviders(
      <PlayerStatsView initialReport={null} initialYear={2026} />
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your statistics could not be loaded."
    );
    expect(screen.queryByText(/500/)).toBeNull();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("table", {
        name: "Colours in your Commander decks",
      })
    ).toBeVisible();
  });

  it("gives up on statistics that stall for 15 seconds and offers the retry (I-04)", async () => {
    const fetchStats = vi
      .fn<typeof fetch>()
      .mockImplementationOnce(answerOnlyWhenAborted)
      .mockResolvedValueOnce(Response.json(twelveDecksSevenGreen()));
    vi.stubGlobal("fetch", fetchStats);

    vi.useFakeTimers();
    try {
      renderWithProviders(
        <PlayerStatsView initialReport={null} initialYear={2026} />
      );
      await act(async () => {
        await vi.advanceTimersByTimeAsync(14_999);
      });
      expect(screen.queryByRole("alert")).toBeNull();
      await act(async () => {
        await vi.advanceTimersByTimeAsync(1);
        // TanStack Query publishes the failure on its own zero-delay timer.
        await vi.runOnlyPendingTimersAsync();
      });
    } finally {
      vi.useRealTimers();
    }

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your statistics could not be loaded."
    );

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));

    expect(
      await screen.findByRole("table", {
        name: "Colours in your Commander decks",
      })
    ).toBeVisible();
  });
});

/** A `fetch` that never answers: it only fails once its signal aborts. */
function answerOnlyWhenAborted(
  _input: RequestInfo | URL,
  init?: RequestInit
): Promise<Response> {
  return new Promise((_, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });
}
