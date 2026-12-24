/**
 * The keep drill as the player meets it (I-07, US-07-119 and US-07-120): from the playtest's
 * start screen to the result, through the real modal, engine and catalogs.
 *
 * A main deck of exactly seven cards is dealt whole each time, so its hand class, and the
 * guide's verdict on it, are known whatever the shuffle. MSW serves the two reads the playtest
 * makes and fails a test that sends anything else, so a drill that recorded a session would fail.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { usePlaytestStore } from "@/lib/playtest/store";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { renderWithProviders } from "@/test/render";
import { PlaytestModal } from "./PlaytestModal";

/** A card search that found nothing. */
const NO_CARDS = { object: "list", total_cards: 0, has_more: false, data: [] };

setupMsw(
  http.get("/api/decks/deck-1/playtest-sessions", () =>
    HttpResponse.json({ sessions: [], summary: { total: 0 } })
  ),
  // In French the playtest asks for the cards' printed names; none is found here.
  http.get("/api/cache/search", () => HttpResponse.json(NO_CARDS)),
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json(NO_CARDS)
  )
);

const cards = (
  count: number,
  name: string,
  card: Partial<DeckCard>
): readonly DeckCard[] =>
  Array.from({ length: count }, (_, index) => {
    const id = `${name} ${index + 1}`;
    return aDeckCard({ ...card, id, name: id });
  });

/** A deck whose every hand holds this many lands and cheap ramp pieces, spells for the rest. */
function aSevenOf(
  hand: { readonly lands: number; readonly ramp: number },
  overrides: Partial<Deck> = {}
): Deck {
  return aDeck({
    name: "Drill Deck",
    commander: aDeckCard({ id: "commander", name: "Commander" }),
    cards: [
      ...cards(hand.lands, "Forest", {
        typeLine: "Basic Land — Forest",
        category: "land",
      }),
      ...cards(hand.ramp, "Signet", {
        typeLine: "Artifact",
        category: "ramp",
        cmc: 2,
      }),
      ...cards(7 - hand.lands - hand.ramp, "Giant", {
        typeLine: "Creature — Giant",
        cmc: 5,
      }),
    ],
    ...overrides,
  });
}

/** Bracket 3 gives this hand +7.2% against a fresh seven: a clear keep. */
const aKeep = () => aSevenOf({ lands: 3, ramp: 1 });

function openPlaytest(deck: Deck, locale: "en" | "fr" = "en") {
  const onClose = vi.fn();
  renderWithProviders(<PlaytestModal deck={deck} onClose={onClose} />, {
    locale,
  });
  return { user: userEvent.setup(), onClose };
}

const button = (name: string | RegExp) => screen.getByRole("button", { name });

/** Opens the playtest's drill from its button, once the button is on screen. */
async function pressDrill(
  user: ReturnType<typeof userEvent.setup>,
  name: string
) {
  const drill = button(name);
  expect(drill).toBeVisible();
  await user.click(drill);
}

/** Opens the playtest, then its keep drill. */
async function openDrill(deck: Deck) {
  const opened = openPlaytest(deck);
  await pressDrill(opened.user, "Keep or mulligan drill");
  return opened;
}

beforeEach(() => {
  usePlaytestStore.setState({ engine: null, isActive: false, setup: null });
});

describe("opening the keep drill", () => {
  // The guide computes its keep rules for Commander decks only.
  it.each([
    { format: "commander", offered: 1 },
    { format: "brawl", offered: 0 },
    { format: "modern", offered: 0 },
  ] as const)(
    "is offered $offered time to a $format deck",
    ({ format, offered }) => {
      openPlaytest({ ...aKeep(), format });

      expect(
        screen.queryAllByRole("button", { name: "Keep or mulligan drill" })
      ).toHaveLength(offered);
    }
  );
});

describe("calling a hand", () => {
  it("shows the seven cards and no advice before the call", async () => {
    await openDrill(aKeep());

    expect(
      screen.getByRole("heading", { name: "Hand 1: first seven" })
    ).toBeInTheDocument();
    const hand = within(screen.getByRole("list", { name: "Cards in hand" }));
    expect(
      hand.getAllByRole("listitem").map((card) => card.textContent)
    ).toEqual(
      expect.arrayContaining(["Forest 1", "Forest 3", "Signet 1", "Giant 3"])
    );
    expect(hand.getAllByRole("listitem")).toHaveLength(7);
    expect(
      screen.queryByText(/in opening hand|cheap ramp|Bracket|guide/)
    ).toBeNull();
  });

  it("reveals the guide's verdict and its margin after the call", async () => {
    const { user } = await openDrill(aKeep());

    await user.click(button("Keep"));

    expect(screen.getByText("You keep, and so does the guide.")).toBeVisible();
    expect(
      screen.getByText("Bracket 3, first seven: +7.2% against a fresh seven.")
    ).toBeVisible();
    expect(screen.queryByRole("button", { name: "Mulligan" })).toBeNull();
  });
});

describe("dealing one hand after another", () => {
  it("draws the free seven after a mulligan, then the first seven of another game", async () => {
    // Bracket 4: -8.3% as a first seven, -1.2% as a free seven.
    const { user } = await openDrill(
      aSevenOf({ lands: 3, ramp: 0 }, { targetBracket: 4 })
    );

    await user.click(button("Mulligan"));
    await user.click(button("Draw the free seven"));

    expect(
      screen.getByRole("heading", { name: "Hand 2: free seven" })
    ).toBeInTheDocument();
    expect(screen.queryByText(/Bracket 4/)).toBeNull();

    await user.click(button("Mulligan"));
    expect(
      screen.getByText("Bracket 4, free seven: -1.2% against going to six.")
    ).toBeVisible();
    await user.click(button("Next hand"));

    expect(
      screen.getByRole("heading", { name: "Hand 3: first seven" })
    ).toBeInTheDocument();
  });
});

// CR 103.5c: the free first mulligan belongs to multiplayer games.
describe("drilling for a two-player game", () => {
  it("asks about a six, judges against a six and offers no free seven", async () => {
    // Bracket 4: -8.3% against a fresh seven, -1.2% against a six.
    const { user } = openPlaytest(
      aSevenOf({ lands: 3, ramp: 0 }, { targetBracket: 4 })
    );
    await user.click(screen.getByRole("checkbox", { name: /Multiplayer/ }));
    await pressDrill(user, "Keep or mulligan drill");
    expect(
      screen.getByText("Keep it, or mulligan down to six cards?")
    ).toBeVisible();

    await user.click(button("Mulligan"));

    expect(
      screen.getByText("Bracket 4, first seven: -1.2% against going to six.")
    ).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Draw the free seven" })
    ).toBeNull();
    await user.click(button("End the drill"));
    await user.click(button("Start a new drill"));
    expect(
      screen.getByText("Keep it, or mulligan down to six cards?")
    ).toBeVisible();
  });
});

describe("ending the drill", () => {
  it("gives the share of matched calls, with judgment calls apart", async () => {
    // Bracket 4: a mulligan as a first seven, a judgment call as a free seven.
    const { user } = await openDrill(
      aSevenOf({ lands: 3, ramp: 0 }, { targetBracket: 4 })
    );
    await user.click(button("Mulligan"));
    await user.click(button("Draw the free seven"));
    await user.click(button("Keep"));
    await user.click(button("Next hand"));
    await user.click(button("Keep"));

    await user.click(button("End the drill"));

    expect(
      screen.getByRole("heading", { name: "Drill result" })
    ).toBeInTheDocument();
    expect(
      screen.getByText("1 of 2 scored calls matched the guide: 50%.")
    ).toBeVisible();
    expect(
      screen.getByText("Judgment calls (margin within 2%), not scored: 1")
    ).toBeVisible();
    expect(
      screen.getByText("Hands without a rule, not scored: 0")
    ).toBeVisible();
    expect(screen.queryByRole("list", { name: "Cards in hand" })).toBeNull();
  });

  it("gives no share when the guide had no clear verdict, and can start again", async () => {
    const { user } = await openDrill(aSevenOf({ lands: 6, ramp: 0 }));
    await user.click(button("Keep"));
    expect(
      screen.getByText(
        "The guide has no rule for this hand, so it is not scored."
      )
    ).toBeVisible();

    await user.click(button("End the drill"));

    expect(
      screen.getByText(
        "The guide had no clear verdict on these hands, so there is no score."
      )
    ).toBeVisible();
    expect(screen.queryByText(/%\.$/)).toBeNull();

    await user.click(button("Start a new drill"));
    expect(
      screen.getByRole("heading", { name: "Hand 1: first seven" })
    ).toBeInTheDocument();
  });

  it("starts no game and files no playtest session", async () => {
    const { user } = await openDrill(aKeep());
    await user.click(button("Keep"));
    await user.click(button("End the drill"));

    expect(
      screen.getByText("Drill hands are not saved as playtest sessions.")
    ).toBeVisible();
    expect(screen.queryByTestId("playtest-result-bar")).toBeNull();
    expect(usePlaytestStore.getState().engine).toBeNull();
  });
});

describe("leaving the drill", () => {
  it("says what is missing when the main deck has no seven cards", async () => {
    const { user } = await openDrill(
      aDeck({ cards: [...cards(6, "Forest", { typeLine: "Basic Land" })] })
    );

    expect(
      screen.getByText(
        "The drill deals hands of seven cards. Add more cards to the main deck first."
      )
    ).toHaveFocus();

    await user.click(button("Back"));
    expect(button("Draw opening hand")).toBeInTheDocument();
  });

  it("goes back to the start screen, where the player's choices still stand", async () => {
    const { user } = openPlaytest(aKeep());
    await user.click(screen.getByRole("checkbox", { name: "Forest 1" }));
    await user.click(button("Keep or mulligan drill"));

    await user.click(button("Back"));

    expect(screen.getByRole("checkbox", { name: "Forest 1" })).toBeChecked();
  });

  it("leaves the drill on Escape, not the playtest", async () => {
    const { user, onClose } = await openDrill(aKeep());

    await user.keyboard("{Escape}");

    expect(button("Draw opening hand")).toBeInTheDocument();
    expect(onClose).not.toHaveBeenCalled();

    await user.keyboard("{Escape}");
    expect(onClose).toHaveBeenCalledOnce();
  });
});

// The pressed button leaves with its step, so without a new place the focus would be lost.
describe("moving the focus with the drill", () => {
  it("goes to the hand, the verdict and the result in turn", async () => {
    const { user } = await openDrill(aKeep());
    expect(
      screen.getByRole("heading", { name: "Hand 1: first seven" })
    ).toHaveFocus();

    await user.click(button("Keep"));
    expect(screen.getByText("You keep, and so does the guide.")).toHaveFocus();

    await user.click(button("Next hand"));
    expect(
      screen.getByRole("heading", { name: "Hand 2: first seven" })
    ).toHaveFocus();

    await user.click(button("End the drill"));
    expect(screen.getByRole("heading", { name: "Drill result" })).toHaveFocus();
  });
});

it("drills in French, on a saved version of the deck too", async () => {
  const user = userEvent.setup();
  renderWithProviders(
    <PlaytestModal
      deck={aKeep()}
      savedVersion={{ snapshotId: "snapshot-1", name: "v1" }}
      onClose={vi.fn()}
    />,
    { locale: "fr" }
  );
  await pressDrill(user, "Exercice : garder ou mulligan");
  expect(screen.getByText("Version sauvegardée : v1")).toBeVisible();
  expect(
    screen.getByText("La garder, ou faire le mulligan gratuit ?")
  ).toBeVisible();

  await user.click(button("Mulligan"));
  expect(
    screen.getByText("Vous faites un mulligan, mais le guide garde.")
  ).toBeVisible();
  await user.click(button("Terminer l’exercice"));

  expect(
    screen.getByText(/^0 sur 1 réponse comme le guide : 0\s%\.$/)
  ).toBeVisible();
});
