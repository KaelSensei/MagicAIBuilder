/**
 * Adding the whole proposal in one click, with a way back (I-76 slices 8 and 9, requirements 7.2,
 * 8.1 and 8.2). The page is the real one; the deck's routes and Scryfall are served by MSW, which
 * keeps every request in the order it came.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import type {
  CompletionAnswer,
  CompletionAnswerLine,
} from "@/lib/deck/completion-answer";
import { useDeckStore } from "@/lib/deck/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckCompletion } from "./DeckCompletion";

const server = setupMsw();

const STONE = {
  scryfallId: "00000000-0000-4000-8000-000000000001",
  name: "Mind Stone",
};
const OPT = { scryfallId: "00000000-0000-4000-8000-000000000002", name: "Opt" };
const ISLAND_ID = "00000000-0000-4000-8000-000000000003";
const SNAPSHOT_NAME = /^Before completion · \d{4}-\d\d-\d\d \d\d:\d\d UTC$/;

const aLine = (
  card: Pick<CompletionAnswerLine, "scryfallId" | "name">
): CompletionAnswerLine => ({
  ...card,
  typeLine: "Artifact",
  manaValue: 2,
  availability: "ownedMayBeInAnotherDeck",
  job: "ramp",
  jobs: [],
  row: aDeckCard({ id: card.scryfallId, name: card.name }),
  alternatives: [],
  fills: [],
});

/** Two cards and 18 basics, for version 7 of a deck that holds 4 Plains and no Island. */
function aProposal(
  overrides: Partial<CompletionAnswer> = {}
): CompletionAnswer {
  const figures = { averageManaValue: 3, gameChangers: 0 };
  return {
    deckName: "Talrand",
    deckVersion: 7,
    deck: aDeck(),
    alternativeCards: [],
    heldBasics: [{ cardId: "plains-row", name: "Plains", quantity: 4 }],
    ruleVersion: 4,
    bracket: 2,
    openSlots: 20,
    landSlots: 18,
    basicLands: {
      split: "evenly",
      basics: [
        { name: "Plains", count: 8 },
        { name: "Island", count: 10 },
      ],
    },
    slotsLeft: 0,
    ownedCopies: [],
    ownedCards: 40,
    ownedCardsRead: 40,
    lines: [aLine(STONE), aLine(OPT)],
    combos: { state: "checked", heldBack: [] },
    drops: { shown: [], total: 0 },
    landFormula: null,
    figures: { before: figures, after: figures, gameChangerLimit: 0 },
    meter: [],
    shortfalls: [],
    ...overrides,
  };
}

const NO_BASICS: Partial<CompletionAnswer> = {
  landSlots: 0,
  heldBasics: [],
  basicLands: { split: "evenly", basics: [] },
};

interface Served {
  /** The proposal of each read, the last one repeated. */
  readonly proposals?: readonly CompletionAnswer[];
  readonly snapshot?: number;
  /** What the snapshot's answer waits for, to keep the page at work. */
  readonly held?: Promise<void>;
  readonly patch?: number;
  readonly restore?: number;
  readonly scryfall?: number;
  /** Printings Scryfall does not know. */
  readonly unknown?: readonly string[];
  /** Printings the deck has no room for, as its sideboard holds them: the route says nothing. */
  readonly noRoom?: readonly string[];
}

/** What reached the deck's routes and Scryfall, in order. */
type Sent = { readonly to: string; readonly body?: unknown };

/** Serves the page, and keeps what it sent after the proposal. */
function serves({
  proposals = [aProposal()],
  snapshot = 201,
  held = Promise.resolve(),
  patch = 200,
  restore = 200,
  scryfall = 200,
  unknown = [],
  noRoom = [],
}: Served = {}): Sent[] {
  const sent: Sent[] = [];
  let reads = 0;
  server.use(
    http.get("*/api/decks/deck-1/completion", () => {
      const answer = proposals[Math.min(reads, proposals.length - 1)];
      reads += 1;
      return HttpResponse.json(answer);
    }),
    http.post<never, { name: string }>(
      "*/api/decks/deck-1/snapshots",
      async ({ request }) => {
        const body = await request.json();
        sent.push({ to: "snapshot", body });
        await held;
        return HttpResponse.json(
          { id: "snap-1", name: body.name, cardList: [] },
          { status: snapshot }
        );
      }
    ),
    http.post<never, { identifiers: { id?: string; name?: string }[] }>(
      "https://api.scryfall.com/cards/collection",
      async ({ request }) => {
        const { identifiers } = await request.json();
        sent.push({ to: "scryfall", body: identifiers });
        const cards = [
          aScryfallCard({ id: STONE.scryfallId, name: STONE.name }),
          aScryfallCard({ id: OPT.scryfallId, name: OPT.name }),
          aScryfallCard({
            id: ISLAND_ID,
            name: "Island",
            type_line: "Basic Land — Island",
          }),
        ].filter(
          ({ id, name }) =>
            !unknown.includes(name) &&
            identifiers.some((asked) => asked.id === id || asked.name === name)
        );
        return HttpResponse.json(
          { object: "list", not_found: [], data: cards },
          { status: scryfall }
        );
      }
    ),
    http.patch<never, { addCards: { scryfallId: string; zone: string }[] }>(
      "*/api/decks/deck-1/cards",
      async ({ request }) => {
        const body = await request.json();
        sent.push({ to: "cards", body });
        const cards = [
          ...body.addCards.filter(
            ({ scryfallId }) => !noRoom.includes(scryfallId)
          ),
          ...noRoom.map((scryfallId) => ({ scryfallId, zone: "sideboard" })),
        ];
        return HttpResponse.json({ cards, version: 8 }, { status: patch });
      }
    ),
    http.post("*/api/decks/deck-1/snapshots/snap-1/restore", ({ request }) => {
      const body = new URL(request.url).searchParams.get("expectedVersion");
      sent.push({ to: "restore", body });
      return HttpResponse.json({ id: "deck-1" }, { status: restore });
    })
  );
  return sent;
}

const open = (locale?: TestLocale) =>
  renderWithProviders(<DeckCompletion deckId="deck-1" />, { locale });
const ADD_ALL = "Add 2 cards and 18 basic lands";
const button = (name: string | RegExp) => screen.findByRole("button", { name });
const press = async (name: string | RegExp) =>
  userEvent.click(await button(name));
const steps = (sent: readonly Sent[]) => sent.map(({ to }) => to);

describe("adding the whole proposal", () => {
  it("saves the deck, then writes every line at once on the version the proposal was made from (8.1)", async () => {
    const sent = serves();
    open();
    expect(
      await screen.findByText(/Your deck is saved in its History first/)
    ).toBeInTheDocument();
    expect(sent).toEqual([]);

    await press(ADD_ALL);

    expect(
      await screen.findByText(
        /^Added to the deck: 2 cards and 18 basic lands\./
      )
    ).toBeInTheDocument();
    expect(steps(sent)).toEqual(["scryfall", "scryfall", "snapshot", "cards"]);
    expect(sent[2]?.body).toEqual({
      name: expect.stringMatching(SNAPSHOT_NAME),
    });
    expect(sent.at(-1)?.body).toEqual({
      expectedVersion: 7,
      fromCompletion: true,
      removeCardIds: [],
      // The deck holds 4 Plains: its row takes the 8 more, with no second row.
      quantityChanges: [{ cardId: "plains-row", quantity: 12 }],
      addCards: [
        expect.objectContaining({
          ...STONE,
          quantity: 1,
          zone: "main",
          printingSource: "owned",
        }),
        expect.objectContaining({ ...OPT, quantity: 1, zone: "main" }),
        expect.objectContaining({
          scryfallId: ISLAND_ID,
          name: "Island",
          quantity: 10,
          zone: "main",
        }),
      ],
    });
  });

  it("reads in French", async () => {
    const sent = serves();
    open("fr");

    await press("Ajouter 2 cartes et 18 terrains de base");

    expect(
      await screen.findByText(
        /^Ajout au deck : 2 cartes et 18 terrains de base\./
      )
    ).toBeInTheDocument();
    expect(sent[2]?.body).toEqual({
      name: expect.stringMatching(/^Avant complétion · .* UTC$/),
    });
    expect(await button("Annuler l'ajout")).toBeEnabled();
  });

  it.each([
    ["cards alone", { ...NO_BASICS }, "Add 2 cards"],
    ["one card", { ...NO_BASICS, lines: [aLine(OPT)] }, "Add 1 card"],
    ["basic lands alone", { lines: [] }, "Add 18 basic lands"],
  ] as const)("counts %s on the button", async (_case, overrides, name) => {
    serves({ proposals: [aProposal(overrides)] });
    open();

    expect(await button(name)).toBeEnabled();
  });

  it("is absent when nothing is proposed", async () => {
    serves({ proposals: [aProposal({ ...NO_BASICS, lines: [] })] });
    open();

    expect(await screen.findByText(/No card you own fills/)).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText(/saved in its History/)).toBeNull();
  });

  it("adds once on a double click", async () => {
    // The button turns into Undo once the cards are in: both clicks land before that.
    const saved = Promise.withResolvers<void>();
    const sent = serves({ held: saved.promise });
    open();

    await userEvent.dblClick(await button(ADD_ALL));
    saved.resolve();

    await screen.findByText(/^Added to the deck/);
    expect(steps(sent)).toEqual(["scryfall", "scryfall", "snapshot", "cards"]);
  });

  it("keeps the cards when the second click of a double click lands on Undo", async () => {
    const sent = serves();
    open();
    const addAll = await button(ADD_ALL);

    fireEvent.click(addAll, { detail: 1 });
    const undo = await button("Undo");
    fireEvent.click(undo, { detail: 2 });

    // An undo would send its request within a few milliseconds.
    await expect(
      waitFor(() => expect(steps(sent)).toHaveLength(5), { timeout: 300 })
    ).rejects.toThrow();
    expect(steps(sent)).toEqual(["scryfall", "scryfall", "snapshot", "cards"]);
    expect(screen.getByText(/^Added to the deck/)).toBeVisible();
  });

  it("says it is at work, with every other button of the page off, and keeps the focus", async () => {
    const saved = Promise.withResolvers<void>();
    serves({ held: saved.promise });
    open();

    await press(ADD_ALL);

    expect(
      await screen.findByText("Saving the deck, then adding the cards.")
    ).toHaveRole("status");
    expect(await button("Add Mind Stone")).toBeDisabled();
    expect(await button("Add Island ×10")).toHaveAttribute(
      "aria-disabled",
      "true"
    );
    expect(await button(ADD_ALL)).toHaveAttribute("aria-disabled", "true");
    expect(await button(ADD_ALL)).toHaveFocus();

    saved.resolve();
    expect(await button("Undo")).toHaveFocus();
  });

  it("leaves no card and no basic land to add a second time", async () => {
    serves();
    open();

    await press(ADD_ALL);

    expect(
      await screen.findByText("Mind Stone added to the deck")
    ).toBeInTheDocument();
    expect(screen.getByText("Island ×10 added to the deck")).toBeVisible();
    expect(
      screen.getAllByRole("button").map(({ textContent }) => textContent)
    ).toEqual(["Undo"]);
  });

  it("has the builder read the deck again", async () => {
    serves();
    useDeckStore.setState({
      decks: { "deck-1": aDeck({ id: "deck-1", version: 7 }) },
    });
    open();

    await press(ADD_ALL);

    await screen.findByText(/^Added to the deck/);
    expect(useDeckStore.getState().decks["deck-1"]?.version).toBeUndefined();
  });

  it("names a card the deck had no room for, and does not count it", async () => {
    serves({
      proposals: [aProposal(NO_BASICS)],
      noRoom: [OPT.scryfallId],
    });
    open();

    await press("Add 2 cards");

    expect(
      await screen.findByText(/^Added to the deck: 1 card\./)
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /the rules allow no more copies in this deck, sideboard included: Opt\./
      )
    ).toBeInTheDocument();
    expect(screen.queryByText("Opt added to the deck")).toBeNull();
  });

  it("says that nothing was added when no card had room, and offers a new proposal", async () => {
    serves({
      proposals: [aProposal({ ...NO_BASICS, lines: [aLine(OPT)] })],
      noRoom: [OPT.scryfallId],
    });
    open();

    await press("Add 1 card");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Nothing was added: the rules allow no more copies of Opt in this deck, sideboard included."
    );
    expect(screen.queryByText(/^Added to the deck/)).toBeNull();
    expect(await button("Make a new proposal")).toBeEnabled();
  });
});

describe("when the whole proposal cannot be added", () => {
  it("writes nothing when the deck cannot be saved first", async () => {
    const sent = serves({ snapshot: 500 });
    open();

    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The deck could not be saved first, so nothing was added. Try again."
    );
    expect(steps(sent)).toEqual(["scryfall", "scryfall", "snapshot"]);
    expect(await button(ADD_ALL)).toBeEnabled();
  });

  it.each([
    ["before the deck is saved", { snapshot: 401 }],
    ["before the cards are written", { patch: 401 }],
  ])("asks to sign in again when the session ends %s", async (_case, ended) => {
    serves(ended);
    open();

    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your session has ended. Sign in again, then add the cards."
    );
  });

  it("writes nothing, not even a snapshot, and names the cards whose data does not come back", async () => {
    const sent = serves({ unknown: ["Opt", "Island"] });
    open();

    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Nothing was added: Scryfall gave no data for Opt, Island\./
    );
    expect(steps(sent)).toEqual(["scryfall", "scryfall"]);
  });

  it.each([
    ["Scryfall does not answer", { scryfall: 500 }],
    ["the deck's server refuses the cards", { patch: 400 }],
  ])("says so when %s, and can be tried again", async (_case, failure) => {
    serves(failure);
    open();

    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The cards could not be added. Try again."
    );
    expect(screen.queryByText(/^Added to the deck/)).toBeNull();

    serves();
    await press(ADD_ALL);

    expect(await screen.findByText(/^Added to the deck/)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it.each([
    ["the answer is lost", () => HttpResponse.error()],
    [
      "the server fails, perhaps after the write",
      () => new HttpResponse(null, { status: 500 }),
    ],
  ])(
    "does not say whether the cards are in when %s, and reads the deck again",
    async (_case, answer) => {
      const full = aProposal({
        ...NO_BASICS,
        deckVersion: 8,
        openSlots: 0,
        lines: [],
      });
      const sent = serves({ proposals: [aProposal(), full] });
      server.use(http.patch("*/api/decks/deck-1/cards", answer));
      open();

      await press(ADD_ALL);

      const news = await screen.findByText(
        /^We could not check whether the cards were added, so this page reads your deck again\. .* in its History as "Before completion · .* UTC"\.$/
      );
      expect(news).toHaveFocus();
      // Every button of the old proposal is gone: the deck may already hold its cards.
      await waitFor(() =>
        expect(screen.queryByRole("button", { name: /^Add/ })).toBeNull()
      );
      expect(steps(sent).filter((to) => to === "snapshot")).toHaveLength(1);
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  it("says the deck changed, writes nothing, and offers a new proposal (409)", async () => {
    serves({
      patch: 409,
      proposals: [
        aProposal(),
        aProposal({ ...NO_BASICS, deckVersion: 9, lines: [aLine(OPT)] }),
      ],
    });
    open();

    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The deck has changed since this proposal, so nothing was added."
    );
    const renew = await button("Make a new proposal");
    expect(renew).toHaveFocus();

    await userEvent.click(renew);

    expect(await button("Add 1 card")).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
    expect(document.body).not.toHaveFocus();
  });
});

describe("undoing the whole add (8.2)", () => {
  it("restores the snapshot, says so, and proposes again", async () => {
    const sent = serves();
    open();
    await press(ADD_ALL);
    expect(
      await screen.findByText(
        /is in its History as "Before completion · .* UTC"\. Undo puts it back/
      )
    ).toBeInTheDocument();

    await press("Undo");

    const undone = await screen.findByText(
      "Undone: the deck is back as it was saved."
    );
    expect(undone).toHaveRole("status");
    expect(undone).toHaveFocus();
    // Only the deck this add left may be replaced.
    expect(sent.at(-1)).toEqual({ to: "restore", body: "8" });
    expect(await button(ADD_ALL)).toBeEnabled();
    expect(await button("Add Mind Stone")).toBeEnabled();

    await press(ADD_ALL);

    expect(await screen.findByText(/^Added to the deck/)).toBeInTheDocument();
    expect(screen.queryByText(/^Undone/)).toBeNull();
  });

  it("undoes nothing when the deck has changed since, and says how to go back anyway", async () => {
    serves({ restore: 409 });
    open();
    await press(ADD_ALL);

    await press("Undo");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^The deck has changed since the cards were added, so nothing was undone\. .* restore "Before completion · .* UTC" from the deck's History: the later changes will be lost\.$/
    );
    expect(await button("Make a new proposal")).toHaveFocus();
    expect(screen.queryByRole("button", { name: "Undo" })).toBeNull();
  });

  it.each<[string, () => Response]>([
    ["no answer comes", () => HttpResponse.error()],
    // The route reads the deck back after its transaction: a failure there answers 500.
    ["the server fails", () => HttpResponse.json({}, { status: 500 })],
  ])(
    "does not say whether the deck is back when %s, and reads it again",
    async (_case, answer) => {
      serves();
      server.use(
        http.post("*/api/decks/deck-1/snapshots/snap-1/restore", answer)
      );
      open();
      await press(ADD_ALL);

      await press("Undo");

      expect(
        await screen.findByText(
          /^We could not check whether the deck was put back, so this page reads it again\./
        )
      ).toHaveFocus();
      expect(await button(ADD_ALL)).toBeEnabled();
    }
  );

  it.each([
    [
      "asks to sign in again when the session has ended",
      401,
      /^Your session has ended, so nothing was undone\. Sign in again, then restore "Before completion · .* UTC" from the deck's History\.$/,
      "Undo",
    ],
    [
      "says that the saved deck is gone from the History",
      404,
      /^"Before completion · .* UTC" is no longer in the deck's History, so nothing was undone\.$/,
      "Make a new proposal",
    ],
    [
      "says when it was refused, and can be tried again",
      429,
      /^The deck could not be put back\. Try again, or restore "Before completion/,
      "Undo",
    ],
  ])("%s", async (_case, restore, words, next) => {
    serves({ restore });
    open();
    await press(ADD_ALL);

    await press("Undo");

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(await button(next)).toHaveFocus();
    expect(screen.getByText(/^Added to the deck/)).toBeInTheDocument();
  });
});

describe("after cards were added one by one", () => {
  /** Serves the single adds and the basics' undo, each answering the next deck version. */
  function servesSingleWrites(sent: Sent[], versions: number[]) {
    const version = () => versions.shift();
    server.use(
      http.get("https://api.scryfall.com/cards/:id", ({ params, request }) => {
        const exact = new URL(request.url).searchParams.get("exact");
        return HttpResponse.json(
          aScryfallCard({
            id: exact === null ? String(params.id) : ISLAND_ID,
            name: exact ?? "Mind Stone",
          })
        );
      }),
      http.get(
        "*/api/cache/cards",
        () => new HttpResponse(null, { status: 404 })
      ),
      http.post("*/api/decks/deck-1/cards", () => {
        sent.push({ to: "card" });
        return HttpResponse.json({ id: "row-1", version: version() });
      }),
      http.delete("*/api/decks/deck-1/cards/row-1", () => {
        sent.push({ to: "remove" });
        return HttpResponse.json({ version: version() });
      })
    );
  }

  it("adds what is left, on the version those adds left", async () => {
    const sent = serves();
    servesSingleWrites(sent, [8, 9]);
    open();

    await press("Add Mind Stone");
    await screen.findByText("Mind Stone added to the deck");
    await press("Add Island ×10");
    await screen.findByText("Island ×10 added to the deck");
    await press("Add 1 card and 8 basic lands");

    await screen.findByText(/^Added to the deck: 1 card and 8 basic lands\./);
    expect(sent.at(-1)?.body).toMatchObject({
      expectedVersion: 9,
      quantityChanges: [{ cardId: "plains-row", quantity: 12 }],
      addCards: [{ name: "Opt" }],
    });
  });

  it("counts a basic land taken back as left to add", async () => {
    const sent = serves();
    servesSingleWrites(sent, [8, 9]);
    open();

    await press("Add Island ×10");
    await press("Undo: Island ×10");
    await press(ADD_ALL);

    await screen.findByText(/^Added to the deck/);
    expect(sent.at(-1)?.body).toMatchObject({ expectedVersion: 9 });
  });

  it("follows no further version when the basic land was already removed elsewhere, so the server refuses", async () => {
    const sent = serves({ patch: 409 });
    servesSingleWrites(sent, [8]);
    server.use(
      http.delete("*/api/decks/deck-1/cards/row-1", () =>
        HttpResponse.json({ error: "Card not found" }, { status: 404 })
      )
    );
    open();

    await press("Add Island ×10");
    await press("Undo: Island ×10");
    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^The deck has changed since this proposal/
    );
    expect(sent.at(-1)?.body).toMatchObject({ expectedVersion: 8 });
  });

  it("keeps the reviewed version when another change came between, so the server refuses", async () => {
    const sent = serves({ patch: 409 });
    // The deck was at 7: an answer of 9 means someone else wrote 8.
    servesSingleWrites(sent, [9]);
    open();

    await press("Add Mind Stone");
    await screen.findByText("Mind Stone added to the deck");
    await press("Add 1 card and 18 basic lands");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /^The deck has changed since this proposal/
    );
    expect(sent.at(-1)?.body).toMatchObject({ expectedVersion: 7 });
  });

  it("no longer says a card could not be added once the whole proposal added it", async () => {
    serves();
    server.use(
      http.get(
        "https://api.scryfall.com/cards/:id",
        () => new HttpResponse(null, { status: 500 })
      ),
      http.get(
        "*/api/cache/cards",
        () => new HttpResponse(null, { status: 404 })
      )
    );
    open();

    await press("Add Mind Stone");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mind Stone could not be added. Try again."
    );
    await press(ADD_ALL);

    expect(
      await screen.findByText("Mind Stone added to the deck")
    ).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("no longer says the deck is as it was saved once a card is added after an undo", async () => {
    const sent = serves();
    servesSingleWrites(sent, [8]);
    open();
    await press(ADD_ALL);
    await press("Undo");
    await screen.findByText(/^Undone/);

    await press("Add Mind Stone");

    await screen.findByText("Mind Stone added to the deck");
    expect(screen.queryByText(/^Undone/)).toBeNull();
  });

  it("has nothing left once every card is in", async () => {
    const sent = serves({
      proposals: [aProposal({ ...NO_BASICS, lines: [aLine(STONE)] })],
    });
    servesSingleWrites(sent, [8]);
    open();

    await press("Add Mind Stone");

    await waitFor(() =>
      expect(screen.queryByRole("button", { name: /^Add/ })).toBeNull()
    );
    expect(
      within(screen.getByRole("list", { name: "Proposed cards" })).getByText(
        "Mind Stone added to the deck"
      )
    ).toBeInTheDocument();
  });
});
