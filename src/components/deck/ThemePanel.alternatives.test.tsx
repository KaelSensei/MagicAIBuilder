/**
 * On-theme alternatives from the Theme panel, driven as a player would (I-102 slice 4).
 *
 * Sociable: the real panel, matcher, query, deck store, Scryfall client and catalogs run. MSW
 * answers the app's own search cache, the shared route every Scryfall search goes through, and the
 * in-memory deck API. No test reaches scryfall.com.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { deckApiHandlers } from "@/test/fake-deck-client";
import { createInMemoryDeckApi, emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { ThemePanel } from "./ThemePanel";

const DECK_ID = "deck-1";

const ATARKA = aDeckCard({
  id: "atarka",
  name: "Atarka, World Render",
  typeLine: "Legendary Creature — Dragon",
  colorIdentity: ["R", "G"],
  category: "commander",
});
const ARCANE_SIGNET = aDeckCard({
  id: "signet",
  name: "Arcane Signet",
  typeLine: "Artifact",
  oracleText:
    "{T}: Add one mana of any color in your commander's color identity.",
  category: "ramp",
});

/** Copied from the cards' Scryfall pages, read 2026-12-25. */
const PATRON = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000a01",
  name: "Patron of the Arts",
  mana_cost: "{2}{R}",
  cmc: 3,
  type_line: "Creature — Dragon",
  oracle_text: "Flying\nWhen this creature enters, create a Treasure token.",
  color_identity: ["R"],
});
const MASCOT = aScryfallCard({
  id: "00000000-0000-4000-8000-000000000a02",
  name: "Three Tree Mascot",
  mana_cost: "{2}",
  cmc: 2,
  type_line: "Artifact Creature — Shapeshifter",
  oracle_text:
    "Changeling (This card is every creature type.)\n{1}, {T}: Add one mana of any color.",
});

const DRAGON_RAMP_QUERY =
  "(t:dragon OR keyword:changeling) " +
  '(o:"add {" OR o:"add one mana" OR o:"search your library for a basic land" OR o:"search your library for up to two basic land" OR o:"treasure token") -t:land ' +
  "id<=RG legal:commander order:cmc";

const deckApi = createInMemoryDeckApi();
/** The searches sent, as "page: query". */
let searches: string[] = [];
/** What the search answers, by page; a page left out fails, as an outage does. */
let pages: Readonly<Record<string, readonly ScryfallCard[]>> = {};
/** What Scryfall itself answers when the search fails: 503 for an outage, 400 for a bad query. */
let failureStatus = 503;

setupMsw(
  ...deckApiHandlers(deckApi),
  http.get("/api/cache/search", ({ request }) => {
    const params = new URL(request.url).searchParams;
    const page = params.get("page") ?? "";
    searches.push(`${page}: ${params.get("query")}`);
    const data = pages[page];
    if (!data) return HttpResponse.json({ error: "down" }, { status: 503 });
    return HttpResponse.json({
      data: {
        object: "list",
        total_cards: Object.values(pages).flat().length,
        has_more: String(Number(page) + 1) in pages,
        data,
      },
    });
  }),
  // With the cache route down the client asks Scryfall itself, which fails too.
  http.get("https://api.scryfall.com/cards/search", () =>
    HttpResponse.json({ details: "down" }, { status: failureStatus })
  )
);

beforeEach(() => {
  searches = [];
  failureStatus = 503;
  pages = { "1": [PATRON, MASCOT] };
  deckApi.reset();
  deckApi.fetchDeck.mockResolvedValue(emptyApiDeck(DECK_ID));
});

function BuilderThemePanel() {
  const deck = useDeckStore((state) => state.decks[DECK_ID]);
  return deck ? <ThemePanel deck={deck} /> : null;
}

/** Opens the panel on a Gruul deck whose Arcane Signet is off its Dragon theme. */
async function openDragonTheme(
  overrides: Partial<Deck> = {},
  locale: TestLocale = "en"
) {
  useDeckStore.setState({
    decks: {
      [DECK_ID]: aDeck({
        id: DECK_ID,
        commander: ATARKA,
        cards: [ARCANE_SIGNET],
        ...overrides,
      }),
    },
    activeDeckId: DECK_ID,
    undoStack: [],
    gameChangerNames: new Set(),
    bannedNames: new Set(),
  });
  const user = userEvent.setup();
  renderWithProviders(<BuilderThemePanel />, { locale });
  await user.click(screen.getByRole("button", { name: /^th[eè]me$/i }));
  await user.type(await screen.findByRole("textbox"), "Dragon");
  return user;
}

const openAlternatives = "Find on-theme alternatives for Arcane Signet";

/** Opens Arcane Signet's alternatives and runs their query. */
async function searchAlternatives(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: openAlternatives }));
  await user.click(
    await screen.findByRole("button", { name: "Run this query" })
  );
}

const results = () =>
  screen.findByRole("list", { name: "On-theme cards for Arcane Signet" });

const mainDeck = () =>
  (useDeckStore.getState().decks[DECK_ID]?.cards ?? []).map(({ name }) => name);

describe("ThemePanel, on-theme alternatives", () => {
  it("shows the query before it runs, and sends nothing until the player runs it", async () => {
    const user = await openDragonTheme();

    const opener = screen.getByRole("button", { name: openAlternatives });
    expect(opener).toHaveAttribute("aria-expanded", "false");
    await user.click(opener);

    expect(await screen.findByText(DRAGON_RAMP_QUERY)).toBeInTheDocument();
    expect(opener).toHaveAttribute("aria-expanded", "true");
    expect(searches).toEqual([]);

    await user.click(screen.getByRole("button", { name: "Run this query" }));
    await results();

    expect(searches).toEqual([`1: ${DRAGON_RAMP_QUERY}`]);
  });

  it("lists the cards by mana value, each with the handle and the role it matched, and hands the focus to the first", async () => {
    const user = await openDragonTheme();
    await searchAlternatives(user);

    const rows = within(await results()).getAllByRole("listitem");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Three Tree Mascot");
    expect(rows[0]).toHaveTextContent(
      "Creature type: Dragon (Oracle text: Changeling)"
    );
    expect(rows[0]).toHaveTextContent(
      "Ramp (Oracle text: {1}, {T}: Add one mana of any color.)"
    );
    expect(rows[1]).toHaveTextContent("Patron of the Arts");
    expect(rows[1]).toHaveTextContent(
      "Creature type: Dragon (type line: Creature — Dragon)"
    );
    expect(screen.getByText("2 cards found")).toBeInTheDocument();
    expect(rows[0]).toHaveFocus();
  });

  it("adds a card to the main deck, replaces nothing, and takes the add back", async () => {
    const user = await openDragonTheme();
    await searchAlternatives(user);
    const [mascot] = within(await results()).getAllByRole("listitem");
    if (!mascot) throw new Error("no result");
    const row = within(mascot);

    await user.click(
      row.getByRole("button", { name: "Add Three Tree Mascot" })
    );

    expect(mainDeck()).toEqual(["Arcane Signet", "Three Tree Mascot"]);
    expect(await row.findByText("In the deck")).toBeInTheDocument();
    expect(screen.getByText("2 of 3 cards on theme")).toBeInTheDocument();
    // CR 903.5b: a Commander deck holds one copy, so a second press adds nothing.
    const add = row.getByRole("button", { name: "Add Three Tree Mascot" });
    expect(add).toHaveAttribute("aria-disabled", "true");
    await user.click(add);
    expect(deckApi.addCard).toHaveBeenCalledTimes(1);

    await user.click(
      await row.findByRole("button", { name: "Undo adding Three Tree Mascot" })
    );

    await waitFor(() => expect(mainDeck()).toEqual(["Arcane Signet"]));
    expect(row.queryByText("In the deck")).not.toBeInTheDocument();
    expect(add).toHaveFocus();
    expect(add).toHaveAttribute("aria-disabled", "false");
  });

  it("keeps the query on an outage, changes nothing in the deck, and tries again from the same button", async () => {
    pages = {};
    const user = await openDragonTheme();
    await searchAlternatives(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Search unavailable. Nothing in the deck changed."
    );
    expect(screen.getByText(DRAGON_RAMP_QUERY)).toBeInTheDocument();
    expect(mainDeck()).toEqual(["Arcane Signet"]);
    const retry = screen.getByRole("button", { name: "Try again" });
    expect(retry).toHaveFocus();

    pages = { "1": [PATRON] };
    await user.click(retry);

    expect(await results()).toHaveTextContent("Patron of the Arts");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says when Scryfall refuses the query itself", async () => {
    pages = {};
    failureStatus = 400;
    const user = await openDragonTheme();
    await searchAlternatives(user);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Scryfall could not read this query. Change the handles."
    );
  });

  it("asks for the format's legal cards, and names no color identity, in a constructed deck", async () => {
    pages = { "1": [] };
    const user = await openDragonTheme({ format: "modern", commander: null });
    await searchAlternatives(user);

    expect(
      await screen.findByText(
        "No on-theme card fills this role in this format."
      )
    ).toBeInTheDocument();
    expect(searches[0]).toContain("legal:modern");
    expect(searches[0]).not.toContain("id<=");
  });

  it("says when no card fills the role, and leads back to the handles, never to an off-theme card", async () => {
    pages = {
      "1": [
        aScryfallCard({
          name: "Sol Ring",
          type_line: "Artifact",
          oracle_text: "{T}: Add {C}{C}.",
        }),
      ],
    };
    const user = await openDragonTheme();
    await searchAlternatives(user);

    expect(
      await screen.findByText(
        "No on-theme card fills this role in this deck’s color identity."
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("Sol Ring")).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: "Change the handles" })
    );

    expect(
      screen.getByRole("textbox", { name: "Value of handle 1" })
    ).toHaveFocus();
  });

  it("shows twenty cards at a time and reads the next page only when they run out", async () => {
    const dragons = Array.from({ length: 25 }, (_, index) => ({
      ...PATRON,
      id: `00000000-0000-4000-8000-0000000001${String(index).padStart(2, "0")}`,
      name: `Dragon ${String(index).padStart(2, "0")}`,
    }));
    pages = { "1": dragons, "2": [{ ...PATRON, cmc: 9, name: "Last Dragon" }] };
    const user = await openDragonTheme();
    await searchAlternatives(user);
    const list = await results();

    expect(within(list).getAllByRole("listitem")).toHaveLength(20);
    expect(screen.getByText("25 cards found so far")).toBeInTheDocument();
    expect(searches).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "Show more cards" }));

    await waitFor(() =>
      expect(within(list).getAllByRole("listitem")).toHaveLength(26)
    );
    expect(searches).toHaveLength(2);
    expect(
      screen.queryByRole("button", { name: "Show more cards" })
    ).not.toBeInTheDocument();
    expect(within(list).getAllByRole("listitem")[20]).toHaveFocus();
  });

  it("keeps the cards read when the next page fails", async () => {
    pages = { "1": [PATRON], "2": [MASCOT] };
    const user = await openDragonTheme();
    await searchAlternatives(user);
    const list = await results();
    pages = { "1": [PATRON] };

    await user.click(screen.getByRole("button", { name: "Show more cards" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Search unavailable."
    );
    expect(list).toHaveTextContent("Patron of the Arts");
    pages = { "1": [PATRON], "2": [MASCOT] };
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(list).toHaveTextContent("Three Tree Mascot"));
  });

  it("asks again before it runs once the theme has changed", async () => {
    const user = await openDragonTheme();
    await searchAlternatives(user);
    await results();

    await user.type(screen.getByRole("textbox"), "s");

    expect(
      await screen.findByRole("button", { name: "Run this query" })
    ).toBeInTheDocument();
    expect(searches).toHaveLength(1);
  });

  it("offers no alternative for an off-theme commander or a card filed under Other", async () => {
    await openDragonTheme({
      commander: { ...ATARKA, typeLine: "Legendary Creature — Human" },
      cards: [{ ...ARCANE_SIGNET, category: "other" }],
    });

    expect(screen.getByText("0 of 2 cards on theme")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /alternatives/ })
    ).not.toBeInTheDocument();
  });

  it("speaks French", async () => {
    const user = await openDragonTheme({}, "fr");

    await user.click(
      screen.getByRole("button", {
        name: "Trouver des cartes du thème pour remplacer Arcane Signet",
      })
    );
    await user.click(
      await screen.findByRole("button", { name: "Lancer cette requête" })
    );

    const list = await screen.findByRole("list", {
      name: "Cartes du thème pour remplacer Arcane Signet",
    });
    expect(list).toHaveTextContent(
      "Type de créature : Dragon (ligne de type : Creature — Dragon)"
    );
    expect(screen.getByText("2 cartes trouvées")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Ajouter Three Tree Mascot" })
    ).toBeInTheDocument();
  });

  it("works from the keyboard alone", async () => {
    const user = await openDragonTheme();

    screen.getByRole("button", { name: openAlternatives }).focus();
    await user.keyboard("{Enter}");
    await screen.findByText(DRAGON_RAMP_QUERY);
    await user.tab();
    expect(
      screen.getByRole("button", { name: "Run this query" })
    ).toHaveFocus();
    await user.keyboard("{Enter}");
    await results();
    await user.tab();
    expect(
      screen.getByRole("button", { name: "Add Three Tree Mascot" })
    ).toHaveFocus();
  });
});
