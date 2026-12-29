import React from "react";
import { screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import type { CommanderDeckSummary } from "@/lib/community/discovery-types";
import { CARD_BACK_URL } from "@/lib/scryfall/images";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { renderWithIntl } from "@/test/render-with-intl";
import { CommanderDecksView } from "./CommanderDecksView";

vi.mock(import("@/i18n/navigation"), async () => ({
  ...(await import("@/test/i18n-navigation-stub")),
  usePathname: () => "/commanders/atraxa/decks",
}));
vi.mock(import("./PublicDeckComparison"), () => ({
  PublicDeckComparison: () => null,
}));

function makeDeck(
  overrides: Partial<CommanderDeckSummary> = {}
): CommanderDeckSummary {
  return {
    id: "deck-1",
    name: "Atraxa counters",
    format: "commander",
    updatedAt: "2026-11-01T00:00:00Z",
    cardCount: 100,
    commander: { name: "Atraxa", imageUri: "", artCropUri: "" },
    author: null,
    score: 3,
    upvotes: 3,
    downvotes: 0,
    viewerVote: null,
    averageRating: 4.5,
    ratingCount: 2,
    badge: null,
    ...overrides,
  };
}

/** @returns the text of the star-rating line of the only deck row */
function ratingText(): string | null {
  return (
    screen.getByText(/2 notes|2 ratings/).previousElementSibling?.textContent ??
    null
  );
}

// The average was printed with `toFixed(1)`, which always uses a dot, so a
// French visitor read "4.5" instead of "4,5".
describe("CommanderDecksView average rating", () => {
  it("uses a decimal comma in French", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[makeDeck()]}
        canVote={false}
      />,
      { locale: "fr" }
    );

    expect(ratingText()).toBe("4,5");
  });

  it("keeps one decimal for a whole-number average", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[makeDeck({ averageRating: 4 })]}
        canVote={false}
      />,
      { locale: "fr" }
    );

    expect(ratingText()).toBe("4,0");
  });

  it("uses a decimal point in English", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[makeDeck()]}
        canVote={false}
      />,
      { locale: "en" }
    );

    expect(ratingText()).toBe("4.5");
  });
});

// I-04 accessibility (AC-04-07, AC-04-08; WCAG 2.2 SC 2.4.6): each deck row's
// vote buttons were named "Upvote" and "Downvote", the same on every row, so a
// screen reader listing the page's buttons could not tell which deck each vote
// is for.
describe("CommanderDecksView vote buttons", () => {
  it("names each deck's vote buttons after the deck", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[
          makeDeck(),
          makeDeck({ id: "deck-2", name: "Atraxa superfriends" }),
        ]}
        canVote
      />
    );

    expect(
      screen.getByRole("button", { name: "Upvote Atraxa counters" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Downvote Atraxa counters" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Upvote Atraxa superfriends" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Downvote Atraxa superfriends" })
    ).toBeInTheDocument();
  });

  it("names the vote buttons in the visitor's language", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[makeDeck()]}
        canVote
      />,
      { locale: "fr" }
    );

    expect(
      screen.getByRole("button", { name: "Voter pour Atraxa counters" })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Voter contre Atraxa counters" })
    ).toBeInTheDocument();
  });
});

// A deck saved with a `commanderName` and no commander row reaches the view as
// a commander named after that `commanderName`, with no image
// (`commander-decks-lookup.ts`). Pinned: the row shows the card back under
// that name instead of failing the page.
describe("CommanderDecksView commander image", () => {
  it("shows the card back, named after the commander, when the commander has no image", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[
          makeDeck({
            commander: {
              name: "Atraxa, Praetors' Voice",
              imageUri: "",
              artCropUri: "",
            },
          }),
        ]}
        canVote={false}
      />
    );

    expect(
      screen.getByRole("img", { name: "Atraxa, Praetors' Voice" })
    ).toHaveAttribute("src", CARD_BACK_URL);
  });
});

describe("CommanderDecksView commander art", () => {
  it("loads the first screen's rows at once, and the others as the visitor reaches them", () => {
    const decks = Array.from({ length: 7 }, (_, index) =>
      makeDeck({ id: `deck-${index}`, name: `Deck ${index}` })
    );
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={decks}
        canVote={false}
      />
    );

    const art = screen.getAllByRole("img", { name: "Atraxa" });
    expect(art.map((image) => image.getAttribute("loading"))).toEqual([
      ...Array<string>(5).fill("eager"),
      ...Array<string>(2).fill("lazy"),
    ]);
    expect(art.map((image) => image.getAttribute("fetchpriority"))).toEqual([
      ...Array<string>(5).fill("high"),
      ...Array<null>(2).fill(null),
    ]);
  });
});

// I-117 requirement 1.1: beside its rating, a deck's name had 83 px on a phone
// and none once the deck had the quality badge.
describe("CommanderDecksView on a phone", () => {
  it("puts the rating and its badge under the deck's name, which wraps", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[makeDeck({ badge: "highly_rated" })]}
        canVote={false}
      />
    );

    const name = screen.getByRole("link", { name: "Atraxa counters" });
    const rating = screen.getByText("Community Favourite").parentElement;
    expect(name).toHaveClass("wrap-anywhere", "sm:truncate");
    expect(name).not.toHaveClass("truncate");
    expect(rating?.parentElement).toContainElement(name);
    expect(rating?.parentElement).toHaveClass("sm:flex");
    expect(rating?.parentElement).not.toHaveClass("flex");
  });

  it("gives the filter a thumb's height on a touch screen", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[makeDeck()]}
        canVote={false}
      />
    );

    expect(screen.getByRole("searchbox")).toHaveClass(TOUCH_MIN_HEIGHT);
  });
});

// Why the arrows do nothing for a visitor was in a hover title, on every row
// (I-64 requirement 4.5).
describe("CommanderDecksView voting", () => {
  it("gives a visitor one link to sign in and vote, and back to this page", () => {
    renderWithIntl(
      <CommanderDecksView
        commanderName="Atraxa"
        decks={[makeDeck(), makeDeck({ id: "deck-2", name: "Atraxa toxic" })]}
        canVote={false}
      />
    );

    expect(
      screen.getByRole("link", { name: "Sign in to vote" })
    ).toHaveAttribute(
      "href",
      "/auth/signin?callbackUrl=%2Fcommanders%2Fatraxa%2Fdecks"
    );
  });

  it("asks a signed-in player for nothing", () => {
    renderWithIntl(
      <CommanderDecksView commanderName="Atraxa" decks={[makeDeck()]} canVote />
    );

    expect(screen.queryByText("Sign in to vote")).toBeNull();
  });
});
