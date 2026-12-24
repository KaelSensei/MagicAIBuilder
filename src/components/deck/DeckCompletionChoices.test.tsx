/**
 * The player's choices on the completion page: swap, skip and "Fill this role" (I-76 slice 8,
 * requirements 7.1 to 7.4). The answer comes from the real engine and the page is the real one; the
 * deck's routes and Scryfall are served by MSW, which keeps every write.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { ownedPool } from "@/lib/collection/owned-pool";
import { completionAnswerOf } from "@/lib/deck/completion-answer-of";
import {
  proposeCompletion,
  type CompletionCandidate,
} from "@/lib/deck/propose-completion";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckCompletion } from "./DeckCompletion";

const server = setupMsw();

const RAMP = "{T}: Add {C}.";
const DRAW = "Draw three cards.";

const aCard = (
  index: number,
  name: string,
  oracle_text: string,
  overrides: Partial<ScryfallCard> = {}
) =>
  aScryfallCard({
    id: `00000000-0000-4000-8000-0000000000${10 + index}`,
    name,
    oracle_text,
    type_line: "Artifact",
    cmc: 3,
    legalities: { commander: "legal" },
    ...overrides,
  });

/** Blue and dear: without it, the deck asks for no blue and its average falls. */
const DYNAMO = aCard(1, "Blue Dynamo", `${RAMP}\n${DRAW}`, {
  mana_cost: "{4}{U}{U}",
  color_identity: ["U"],
  cmc: 6,
});
const STONE = aCard(2, "Mind Stone", RAMP);
const PRISM = aCard(3, "Prism", RAMP);
const OPT = aCard(4, "Opt", DRAW);
const BASICS = ["Plains", "Island"].map((name, index) =>
  aCard(5 + index, name, "", { type_line: `Basic Land — ${name}` })
);
const EVERY_CARD = [DYNAMO, STONE, PRISM, OPT, ...BASICS];

/** Two open slots (Blue Dynamo for ramp, then Opt) and six for lands; the deck holds 30 Plains. */
function theAnswer() {
  const deck = aDeck({
    name: "Talrand",
    targetBracket: 2,
    commander: aDeckCard({
      id: "commander",
      name: "Commander",
      manaCost: "{2}{W}",
      colorIdentity: ["W", "U"],
    }),
    cards: [
      aDeckCard({
        id: "plains-row",
        name: "Plains",
        typeLine: "Basic Land — Plains",
        oracleText: "",
        category: "land",
        quantity: 30,
      }),
      aDeckCard({
        id: "filler",
        name: "Filler",
        manaCost: "{2}{W}",
        typeLine: "Creature",
        oracleText: "",
        cmc: 3,
        quantity: 61,
      }),
    ],
  });
  const pool = [DYNAMO, STONE, PRISM, OPT].map((card): CompletionCandidate => ({
    card,
    availability: "ownedMayBeInAnotherDeck",
  }));
  return completionAnswerOf({
    deck,
    version: 7,
    proposal: proposeCompletion({ deck, bracket: 2, pool }),
    combos: { state: "checked", heldBack: [] },
    owned: ownedPool({
      collection: pool.map(({ card }) => ({ name: card.name, quantity: 1 })),
      deck: deck.cards,
    }),
    ownedCardsRead: pool.length,
  });
}

interface Write {
  readonly fromCompletion?: boolean;
  readonly name?: string;
  readonly addCards?: readonly { name: string; quantity: number }[];
  readonly quantityChanges?: readonly { cardId: string; quantity: number }[];
}

/** Serves the page; `status` is what the deck's card routes answer. */
function serves(status = 200) {
  const writes: Write[] = [];
  const reads = { proposals: 0 };
  let version = 7;
  const saved = async (request: Request) => {
    const body: Write = await request.json();
    writes.push(body);
    version += 1;
    return HttpResponse.json(
      {
        id: "row-1",
        version,
        cards: (body.addCards ?? []).map((card) => ({ ...card, zone: "main" })),
      },
      { status }
    );
  };
  server.use(
    http.get("*/api/decks/deck-1/completion", () => {
      reads.proposals += 1;
      return HttpResponse.json(theAnswer());
    }),
    http.post("*/api/decks/deck-1/snapshots", () =>
      HttpResponse.json({ id: "snap-1", name: "Before", cardList: [] })
    ),
    http.patch("*/api/decks/deck-1/cards", ({ request }) => saved(request)),
    http.post("*/api/decks/deck-1/cards", ({ request }) => saved(request)),
    http.get(
      "*/api/cache/cards",
      () => new HttpResponse(null, { status: 404 })
    ),
    http.get("https://api.scryfall.com/cards/named", ({ request }) => {
      const name = new URL(request.url).searchParams.get("exact");
      return HttpResponse.json(EVERY_CARD.find((card) => card.name === name));
    }),
    http.get("https://api.scryfall.com/cards/:id", ({ params }) =>
      HttpResponse.json(EVERY_CARD.find(({ id }) => id === params.id))
    ),
    http.post<never, { identifiers: { id?: string; name?: string }[] }>(
      "https://api.scryfall.com/cards/collection",
      async ({ request }) => {
        const { identifiers } = await request.json();
        return HttpResponse.json({
          object: "list",
          not_found: [],
          data: EVERY_CARD.filter(({ id, name }) =>
            identifiers.some((asked) => asked.id === id || asked.name === name)
          ),
        });
      }
    )
  );
  return { writes, reads };
}

const open = (locale?: TestLocale) =>
  renderWithProviders(<DeckCompletion deckId="deck-1" />, { locale });
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const press = async (name: string | RegExp) =>
  userEvent.click(await button(name));
/** The slots of one job. */
const slotsOf = (job: string) =>
  within(screen.getByRole("list", { name: job }));
const rampSlot = () => slotsOf("Ramp").getAllByRole("listitem")[0];
const swapInStone = async () => {
  await userEvent.click(await screen.findByText("2 alternatives"));
  await press("Swap in Mind Stone");
};

describe("the slots of a proposal (7.1)", () => {
  it("are grouped by job, each with its alternatives and why, closed at first", async () => {
    serves();
    open();

    expect(
      await screen.findByRole("heading", { level: 2, name: "Ramp" })
    ).toBeInTheDocument();
    expect(rampSlot()).toHaveTextContent("Blue Dynamo");
    expect(slotsOf("Card draw").getByText("Opt")).toBeInTheDocument();
    const alternatives = screen.getByRole("list", {
      name: "Alternatives to Blue Dynamo",
      hidden: true,
    });
    expect(alternatives).not.toBeVisible();

    await userEvent.click(screen.getByText("2 alternatives"));

    expect(alternatives).toBeVisible();
    expect(
      within(alternatives)
        .getAllByRole("button")
        .map(({ textContent }) => textContent)
    ).toEqual(["Swap in Mind Stone", "Swap in Prism"]);
    expect(alternatives).toHaveTextContent("Ramp: 0 → 1, aiming at 9 to 13");
  });

  it("read in French", async () => {
    serves();
    open("fr");

    expect(
      await screen.findByRole("heading", {
        level: 2,
        name: "Accélération de mana",
      })
    ).toBeInTheDocument();
    expect(screen.getByText("2 autres choix")).toBeInTheDocument();
    await press("Passer Opt");
    expect(
      screen.getByText("Passée : la place reste libre.")
    ).toBeInTheDocument();
    expect(await button("Remplir ce rôle : Pioche")).toBeInTheDocument();
  });
});

describe("a swap", () => {
  it("changes the slot, its counts and the lands, without asking the server again (7.3, 7.4)", async () => {
    const { reads, writes } = serves();
    open();
    expect(await button("Add Island ×6")).toBeInTheDocument();

    await swapInStone();

    expect(rampSlot()).toHaveTextContent("Mind Stone");
    expect(rampSlot()).toHaveTextContent("In place of Blue Dynamo");
    expect(screen.getByText("Mind Stone", { selector: "p" })).toHaveFocus();
    // Blue Dynamo drew cards too: Opt is now the first card that does.
    expect(slotsOf("Card draw").getByText(/Card draw: 0 → 1/)).toBeVisible();
    expect(
      screen.getByText("Average mana value: 3.00 now → 3.00 with these cards")
    ).toBeInTheDocument();
    expect(await button("Add Plains ×6")).toBeInTheDocument();
    expect(
      screen.getByText("Card draw: 9 missing with your choices.")
    ).toBeInTheDocument();
    expect(reads.proposals).toBe(1);
    expect(writes).toEqual([]);
  });

  it("is what the whole proposal then writes, marked for the server to check", async () => {
    const { writes } = serves();
    open();
    await swapInStone();

    await press("Add 2 cards and 6 basic lands");

    expect(
      await screen.findByText(/^Added to the deck: 2 cards/)
    ).toBeVisible();
    expect(writes).toEqual([
      expect.objectContaining({
        fromCompletion: true,
        addCards: [
          expect.objectContaining({ name: "Mind Stone", quantity: 1 }),
          expect.objectContaining({ name: "Opt", quantity: 1 }),
        ],
        // Six more in the row the deck holds, and no Island.
        quantityChanges: [{ cardId: "plains-row", quantity: 36 }],
      }),
    ]);
  });

  it("can be taken back from the same list", async () => {
    serves();
    open();
    await swapInStone();

    await press("Swap in Blue Dynamo");

    expect(rampSlot()).toHaveTextContent("Blue Dynamo");
    expect(screen.queryByText(/In place of/)).toBeNull();
    expect(await button("Add Island ×6")).toBeInTheDocument();
  });

  it("no longer moves the basic lands once some are in the deck", async () => {
    const { writes } = serves();
    open();
    await press("Add Island ×6");
    await button("Undo: Island ×6");

    await swapInStone();

    expect(await button("Undo: Island ×6")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add Plains/ })).toBeNull();
    await press("Add 2 cards");
    await waitFor(() => expect(writes).toHaveLength(2));
    expect(writes[1]?.quantityChanges).toEqual([]);
  });

  it("is over once the card is in the deck", async () => {
    const { writes } = serves();
    open();
    await swapInStone();

    await press("Add Mind Stone");

    expect(
      await screen.findByText("Mind Stone added to the deck")
    ).toBeInTheDocument();
    expect(writes).toEqual([
      expect.objectContaining({ name: "Mind Stone", fromCompletion: true }),
    ]);
    expect(screen.queryByText("2 alternatives")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Skip Mind Stone" })
    ).toBeNull();
  });
});

describe("the owned share of the deck (7.4)", () => {
  it.each<[TestLocale, string, string, string]>([
    [
      "en",
      "Cards you own: 30 of 92 now → 32 of 94 with these cards. Any printing counts, and basic lands count as owned.",
      "Skip Opt",
      "Cards you own: 30 of 92 now → 31 of 93 with these cards. Any printing counts, and basic lands count as owned.",
    ],
    [
      "fr",
      "Cartes que vous possédez : 30 sur 92 maintenant → 32 sur 94 avec ces cartes. Toutes les éditions comptent, et les terrains de base comptent comme possédés.",
      "Passer Opt",
      "Cartes que vous possédez : 30 sur 92 maintenant → 31 sur 93 avec ces cartes. Toutes les éditions comptent, et les terrains de base comptent comme possédés.",
    ],
  ])("follows a skip, in %s", async (locale, proposed, skip, afterSkip) => {
    serves();
    open(locale);

    expect(await screen.findByText(proposed)).toBeInTheDocument();
    await press(skip);

    expect(screen.getByText(afterSkip)).toBeInTheDocument();
  });

  it("is given once when every card is skipped", async () => {
    serves();
    open();

    await press("Skip Opt");
    await press("Skip Blue Dynamo");

    expect(
      screen.getByText(
        "Cards you own: 30 of 92. Any printing counts, and basic lands count as owned."
      )
    ).toBeInTheDocument();
  });
});

describe("a skip", () => {
  it("leaves the slot open and the card out of the write, until it is put back", async () => {
    const { writes } = serves();
    open();
    const skip = await button("Skip Opt");

    await userEvent.click(skip);

    expect(screen.getByText("Skipped: the slot stays open.")).toBeVisible();
    expect(screen.getByText(/^1 slot is left/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add Opt" })).toBeNull();
    expect(await button("Put back Opt")).toHaveFocus();
    expect(await button("Add 1 card and 6 basic lands")).toBeEnabled();

    await press("Put back Opt");

    expect(await button("Add 2 cards and 6 basic lands")).toBeEnabled();
    expect(await button("Add Opt")).toBeEnabled();
    expect(writes).toEqual([]);
  });

  it("is undone for a whole job by Fill this role, which writes nothing (7.2)", async () => {
    const { writes } = serves();
    open();
    expect(await button("Skip Blue Dynamo")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /^Fill this role/ })
    ).toBeNull();
    await swapInStone();
    await press("Skip Mind Stone");

    await press("Fill this role: Ramp");

    // The top pick, not the card that was swapped in.
    expect(rampSlot()).toHaveTextContent("Blue Dynamo");
    expect(screen.getByRole("heading", { name: "Ramp" })).toHaveFocus();
    expect(
      screen.queryByRole("button", { name: /^Fill this role/ })
    ).toBeNull();
    expect(writes).toEqual([]);
  });
});

describe("a card the server no longer accepts", () => {
  it("is not added on its own, and says why", async () => {
    serves(422);
    open();

    await press("Add Opt");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Opt was not added: it no longer fits this deck, or it is no longer in your collection."
    );
  });

  it("stops the whole proposal, and a new one is offered", async () => {
    const { reads } = serves(422);
    open();

    await press("Add 2 cards and 6 basic lands");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nothing was added: a proposed card no longer fits this deck, or is no longer in your collection."
    );
    await press("Make a new proposal");
    await waitFor(() => expect(reads.proposals).toBe(2));
  });
});
