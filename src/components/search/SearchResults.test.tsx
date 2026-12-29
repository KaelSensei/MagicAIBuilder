import type { ComponentProps } from "react";
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { SessionProvider } from "next-auth/react";
import { SearchResults } from "./SearchResults";
import { renderWithIntl } from "@/test/render-with-intl";
import { renderWithProviders } from "@/test/render";
import { aScryfallCard } from "@/test/builders/scryfall";
import { ScryfallApiError } from "@/lib/scryfall/api-error";
import type { CollectionOnlyState } from "@/hooks/useCardSearchResults";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { EmptySearchNextStep } from "./EmptySearchResult";

function card(id: string, name: string): ScryfallCard {
  return { id, name, cmc: 1, type_line: "Artifact", color_identity: [] };
}

/** An empty result that offers nothing more, as the builder's By Set tab does. */
const NO_NEXT_STEP: EmptySearchNextStep = { kind: "none" };

function renderOwned(
  cards: readonly ScryfallCard[],
  collectionOnly: CollectionOnlyState,
  locale: "en" | "fr" = "en"
) {
  // A listed card offers a quick add to the collection, which reads the session.
  return renderWithIntl(
    <SessionProvider session={null}>
      <SearchResults
        cards={cards}
        isLoading={false}
        error={null}
        totalCards={cards.length}
        collectionOnly={collectionOnly}
        nextStep={NO_NEXT_STEP}
        waitingFor={null}
      />
    </SessionProvider>,
    { locale }
  );
}

describe("SearchResults with Collection only on", () => {
  it("tells a guest that the filter needs an account instead of showing no results", () => {
    renderOwned([], { kind: "signedOut" });

    expect(screen.getByRole("status").textContent).toBe(
      "Sign in and add cards to your collection to see only the cards you own."
    );
    expect(
      screen.queryByText("No cards found. Try a different search.")
    ).toBeNull();
  });

  it("tells a player that their collection is empty", () => {
    renderOwned([], { kind: "emptyCollection" });

    expect(screen.getByRole("status").textContent).toBe(
      "Your collection is empty. Add cards to it, and this filter will show only the cards you own."
    );
  });

  it("says the collection could not be loaded", () => {
    renderOwned([], { kind: "collectionUnavailable" });

    expect(screen.getByRole("status").textContent).toBe(
      "Your collection could not be loaded, so the cards you own cannot be shown. Reload the page to try again."
    );
  });

  it("counts the owned cards and says how much of the search was checked when it stopped early", () => {
    renderOwned(
      [card("sol-ring", "Sol Ring"), card("command-tower", "Command Tower")],
      {
        kind: "scanned",
        scannedCards: 700,
        totalMatches: 3214,
        complete: false,
      }
    );

    expect(screen.getByText("2 cards you own")).toBeDefined();
    expect(
      screen.getByText(
        "Checked the 700 most-played of 3,214 matching cards. Narrow your search to check the rest."
      )
    ).toBeDefined();
    expect(screen.getByText("Sol Ring")).toBeDefined();
  });

  it("says nothing about coverage when every match was checked", () => {
    renderOwned([card("sol-ring", "Sol Ring")], {
      kind: "scanned",
      scannedCards: 3,
      totalMatches: 3,
      complete: true,
    });

    expect(screen.getByText("1 card you own")).toBeDefined();
    expect(screen.queryByText(/Checked the/)).toBeNull();
  });

  it("says that none of the owned cards match, and how much was checked", () => {
    renderOwned([], {
      kind: "scanned",
      scannedCards: 700,
      totalMatches: 900,
      complete: false,
    });

    expect(
      screen.getByText("None of the cards you own match this search.")
    ).toBeDefined();
    expect(
      screen.getByText(/Checked the 700 most-played of 900/)
    ).toBeDefined();
  });

  // Sonar S6819: the native <output> carries the status role, and the polite,
  // atomic announcement that role="status" implied stays explicit.
  it("says why nothing was searched in a polite, native status output", () => {
    renderOwned([], { kind: "signedOut" });

    const notice = screen.getByRole("status");
    expect(notice).toBeInstanceOf(HTMLOutputElement);
    expect(notice).not.toHaveAttribute("role");
    expect(notice).toHaveAttribute("aria-live", "polite");
    expect(notice).toHaveAttribute("aria-atomic", "true");
  });

  it("speaks French to a French player", () => {
    renderOwned([], { kind: "emptyCollection" }, "fr");

    expect(screen.getByRole("status").textContent).toBe(
      "Votre collection est vide. Ajoutez-y des cartes : ce filtre n'affichera alors que les cartes que vous possédez."
    );
  });
});

/** The props of a search in flight or settled; each test overrides what its state needs. */
function searchProps(
  overrides: Partial<ComponentProps<typeof SearchResults>> = {}
): ComponentProps<typeof SearchResults> {
  return {
    cards: [],
    isLoading: false,
    error: null,
    nextStep: NO_NEXT_STEP,
    waitingFor: null,
    ...overrides,
  };
}

/** Renders the results as a guest: a listed card's quick add reads the session. */
function renderSearch(props: ComponentProps<typeof SearchResults>) {
  return renderWithProviders(<SearchResults {...props} />, { session: null });
}

describe("SearchResults announces the search to a screen-reader player", () => {
  it("says it is searching, then how many cards came back", () => {
    const { rerender } = renderSearch(searchProps({ isLoading: true }));
    expect(screen.getByRole("status").textContent).toBe("Searching…");

    rerender(
      <SearchResults
        {...searchProps({
          cards: [aScryfallCard({ name: "Sol Ring" })],
          totalCards: 42,
        })}
      />
    );

    expect(screen.getByRole("status").textContent).toBe("42 results");
  });

  it("keeps the same status region mounted from searching to the results, so the change is announced", () => {
    const { rerender } = renderSearch(searchProps({ isLoading: true }));
    const whileSearching = screen.getByRole("status");

    rerender(
      <SearchResults
        {...searchProps({ cards: [aScryfallCard()], totalCards: 1 })}
      />
    );

    expect(screen.getByRole("status")).toBe(whileSearching);
    expect(whileSearching).toBeInstanceOf(HTMLOutputElement);
    expect(whileSearching).toHaveAttribute("aria-live", "polite");
    expect(whileSearching).toHaveAttribute("aria-atomic", "true");
  });

  it("says that nothing matched, politely", () => {
    renderSearch(searchProps({ totalCards: 0 }));

    expect(screen.getByRole("status").textContent).toBe(
      "No cards found. Try a different search."
    );
  });

  it("announces a failed search as one alert and leaves the polite region mounted and silent", () => {
    renderSearch(searchProps({ error: new Error("Scryfall is unavailable.") }));

    expect(screen.getAllByRole("alert")).toHaveLength(1);
    expect(screen.getByRole("alert").textContent).toBe(
      "Card search is unavailable right now. Try again in a moment."
    );
    expect(document.querySelector("[data-status='error']")).not.toBeNull();
    const status = screen.getByRole("status");
    expect(status).toBeInstanceOf(HTMLOutputElement);
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(status.textContent).toBe("");
  });

  it("tells the player Scryfall could not read a query it rejected with 400", () => {
    renderSearch(
      searchProps({
        error: new ScryfallApiError(400, 'Invalid expression "zz:"'),
      })
    );

    expect(screen.getByRole("alert").textContent).toBe(
      "Scryfall could not read this search. Check its syntax."
    );
    expect(screen.queryByText(/Invalid expression/)).toBeNull();
  });

  it("says card search is unavailable when the player is offline", () => {
    renderSearch(searchProps({ error: new TypeError("Failed to fetch") }));

    expect(screen.getByRole("alert").textContent).toBe(
      "Card search is unavailable right now. Try again in a moment."
    );
    expect(screen.queryByText("Failed to fetch")).toBeNull();
  });

  it("tells a French player that card search is unavailable when Scryfall answers 503, without the raw error", () => {
    renderWithProviders(
      <SearchResults
        {...searchProps({
          error: new Error("Scryfall API error 503: Service Unavailable"),
        })}
      />,
      { session: null, locale: "fr" }
    );

    const alert = screen.getByRole("alert");
    expect(alert.textContent).toBe(
      "La recherche de cartes est indisponible pour le moment. Réessayez dans un instant."
    );
    expect(screen.queryByText(/Scryfall API error/)).toBeNull();
  });

  it("says how many owned cards a Collection only search kept", () => {
    renderSearch(
      searchProps({
        cards: [
          aScryfallCard({ name: "Sol Ring" }),
          aScryfallCard({
            id: "00000000-0000-4000-8000-000000000002",
            name: "Command Tower",
          }),
        ],
        totalCards: 3214,
        collectionOnly: {
          kind: "scanned",
          scannedCards: 3214,
          totalMatches: 3214,
          complete: true,
        },
      })
    );

    expect(screen.getByRole("status").textContent).toBe("2 cards you own");
  });

  it("announces in French to a French player", () => {
    renderWithProviders(
      <SearchResults
        {...searchProps({ cards: [aScryfallCard()], totalCards: 42 })}
      />,
      { session: null, locale: "fr" }
    );

    expect(screen.getByRole("status").textContent).toBe("42 résultats");
  });
});

/*
 * A search with no result showed the query it ran and nothing else. It now
 * says what to do next: clear the filters that narrow it, or try the search
 * syntax (I-13 AC-13-05, design audit S11). The page decides which of them
 * applies (`components/builder/empty-search-next-step.ts`, rendered through the
 * builder in `page.search-query.test.tsx`); this list renders the step it gets.
 */
describe("SearchResults with no result", () => {
  const SYNTAX_HINT =
    "Tip: search by type or rules text, for example t:dragon o:flying.";

  /** "Clear filters", calling `onClearFilters`. */
  function clearFiltersStep(
    onClearFilters: () => void = vi.fn()
  ): EmptySearchNextStep {
    return { kind: "clearFilters", onClearFilters };
  }

  it("offers Clear filters when it is the step given, and clears them on a press", async () => {
    const onClearFilters = vi.fn();
    const user = userEvent.setup();
    renderSearch(
      searchProps({ totalCards: 0, nextStep: clearFiltersStep(onClearFilters) })
    );

    await user.click(screen.getByRole("button", { name: "Clear filters" }));

    expect(onClearFilters).toHaveBeenCalledOnce();
    expect(screen.queryByText(SYNTAX_HINT)).toBeNull();
  });

  it("suggests the search syntax, with an example, when it is the step given", () => {
    renderSearch(
      searchProps({ totalCards: 0, nextStep: { kind: "syntaxHint" } })
    );

    expect(screen.getByText(SYNTAX_HINT)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  // The French line wraps in the builder's 300 px panel: it lay against the
  // panel's left edge, over a centred hint.
  it("centres the line that says so over the hint, off the panel's edges", () => {
    renderSearch(
      searchProps({ totalCards: 0, nextStep: { kind: "syntaxHint" } })
    );

    for (const line of [
      screen.getByRole("status"),
      screen.getByText(SYNTAX_HINT),
    ]) {
      expect(line).toHaveClass("px-4", "text-center");
    }
  });

  it("offers neither when the page gives no next step", () => {
    renderSearch(searchProps({ totalCards: 0, nextStep: NO_NEXT_STEP }));

    expect(screen.getByRole("status").textContent).toBe(
      "No cards found. Try a different search."
    );
    expect(screen.queryByText(SYNTAX_HINT)).toBeNull();
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();
  });

  it("keeps announcing that nothing matched, apart from the next step", () => {
    renderSearch(searchProps({ totalCards: 0, nextStep: clearFiltersStep() }));

    expect(screen.getByRole("status").textContent).toBe(
      "No cards found. Try a different search."
    );
  });

  it("offers neither while the search runs or after it fails", () => {
    const { rerender } = renderSearch(
      searchProps({ isLoading: true, nextStep: clearFiltersStep() })
    );
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();

    rerender(
      <SearchResults
        {...searchProps({
          error: new Error("down"),
          nextStep: clearFiltersStep(),
        })}
      />
    );
    expect(screen.queryByRole("button", { name: "Clear filters" })).toBeNull();

    rerender(
      <SearchResults
        {...searchProps({
          error: new Error("down"),
          nextStep: { kind: "syntaxHint" },
        })}
      />
    );
    expect(screen.queryByText(SYNTAX_HINT)).toBeNull();
  });

  it("speaks French to a French player, addressing them as « vous »", () => {
    const { unmount } = renderWithProviders(
      <SearchResults
        {...searchProps({ totalCards: 0, nextStep: clearFiltersStep() })}
      />,
      { session: null, locale: "fr" }
    );
    expect(
      screen.getByRole("button", { name: "Effacer les filtres" })
    ).toBeInTheDocument();
    unmount();

    renderWithProviders(
      <SearchResults
        {...searchProps({ totalCards: 0, nextStep: { kind: "syntaxHint" } })}
      />,
      { session: null, locale: "fr" }
    );

    expect(
      screen.getByText(
        "Astuce : cherchez par type ou par texte de règles, par exemple t:dragon o:flying."
      )
    ).toBeInTheDocument();
  });
});

/*
 * By Set and By Color send no search until the player chooses a set or colours. The page says
 * which choice its tab waits for (`components/builder/search-waiting-for.ts`), and the list asks
 * for it instead of saying that no card was found (I-13).
 */
describe("SearchResults before the tab has sent a search", () => {
  it("asks for a set in the polite status line, with no empty result or next step", () => {
    renderSearch(
      searchProps({
        waitingFor: "set",
        nextStep: { kind: "clearFilters", onClearFilters: vi.fn() },
      })
    );

    const status = screen.getByRole("status");
    expect(status.textContent).toBe("Choose a set to list its cards.");
    expect(status).toHaveAttribute("aria-live", "polite");
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("asks for colours on By Color", () => {
    renderSearch(searchProps({ waitingFor: "colors" }));

    expect(screen.getByRole("status").textContent).toBe(
      "Choose colors to list their cards."
    );
  });

  it("keeps the same status region mounted once the chosen set is searched, so the search is announced", () => {
    const { rerender } = renderSearch(searchProps({ waitingFor: "set" }));
    const whileWaiting = screen.getByRole("status");

    rerender(<SearchResults {...searchProps({ isLoading: true })} />);

    expect(screen.getByRole("status")).toBe(whileWaiting);
    expect(whileWaiting.textContent).toBe("Searching…");
  });

  it("asks a French player, addressing them as « vous »", () => {
    const { unmount } = renderWithProviders(
      <SearchResults {...searchProps({ waitingFor: "set" })} />,
      { session: null, locale: "fr" }
    );
    expect(screen.getByRole("status").textContent).toBe(
      "Choisissez une édition pour en afficher les cartes."
    );
    unmount();

    renderWithProviders(
      <SearchResults {...searchProps({ waitingFor: "colors" })} />,
      { session: null, locale: "fr" }
    );

    expect(screen.getByRole("status").textContent).toBe(
      "Choisissez des couleurs pour en afficher les cartes."
    );
  });
});

/*
 * The grid and list switch sits in the header row of a listed result only: there is nothing to
 * lay out while the search runs. `SearchViewModeToggle.test.tsx` pins the switch itself.
 */
describe("SearchResults' result view switch", () => {
  it("offers the Result view switch above a listed result, and not while searching", () => {
    const { rerender } = renderSearch(
      searchProps({ cards: [aScryfallCard()], totalCards: 1 })
    );
    expect(
      screen.getByRole("group", { name: "Result view" })
    ).toBeInTheDocument();

    rerender(<SearchResults {...searchProps({ isLoading: true })} />);

    expect(screen.queryByRole("group", { name: "Result view" })).toBeNull();
  });
});

// I-64 requirement 4.5: hover titles alone said what a row's press, "Own" and the marks do.
describe("the info button of the results", () => {
  const OF_THE_MARKS =
    "On a picture, “Own” adds the card to your collection. A tick and a number say how many copies you own. △▽ marks a double-faced card, and △▽ LAND one with a land on its back.";

  it.each([
    ["printing", "Press a card to choose its printing."],
    ["commander", "Press a card to make it the commander."],
    ["partner", "Press a card to make it the partner."],
    ["companion", "Press a card to make it the companion."],
  ] as const)(
    "says what a press does while it picks a %s, and what the marks mean",
    async (press, words) => {
      renderSearch(
        searchProps({ cards: [aScryfallCard()], totalCards: 1, press })
      );

      await userEvent.click(
        screen.getByRole("button", { name: "About these results" })
      );

      expect((await screen.findByRole("note")).textContent).toBe(
        `${words} ${OF_THE_MARKS}`
      );
    }
  );

  it("is not there while there is no card to press", () => {
    renderSearch(searchProps({ isLoading: true }));

    expect(
      screen.queryByRole("button", { name: "About these results" })
    ).toBeNull();
  });
});
