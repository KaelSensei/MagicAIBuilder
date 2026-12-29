/**
 * The owned substitute from a deck row (I-76 slice 10, group 9): the menu item, the reasons, the swap
 * and its undo. The rows, the menu, the dialog and the deck store are the real ones; the deck's
 * routes are served by MSW. What the server checks and stores is pinned by the routes' own tests.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type JsonBodyType } from "msw";
import type { Session } from "next-auth";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { CardListItem } from "@/components/card/CardListItem";
import { useCollectionStore } from "@/lib/collection/store";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";
import { useDeckStore } from "@/lib/deck/store";
import { apiDeckToStoreDeck } from "@/lib/deck/store-factories";
import type { SubstituteAnswer } from "@/lib/deck/substitute-answer";
import type { Deck, DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { emptyApiDeck } from "@/test/fake-deck-client";
import { setupMsw } from "@/test/msw";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { substituteDialogCode } from "./SubstituteDialogSlot";

const server = setupMsw(
  http.get("*/api/collection/commitments", () =>
    HttpResponse.json({ printings: [] })
  )
);
const PLAYER: Session = {
  user: { id: "player-1", name: "Player" },
  expires: "2099-01-01T00:00:00.000Z",
};

const STUDY = aDeckCard({
  id: "row-study",
  scryfallId: "study-print",
  name: "Rhystic Study",
  typeLine: "Enchantment",
  cmc: 3,
});
const BOSS = aDeckCard({ id: "boss", name: "Talrand" });
const INSIGHT_ID = "00000000-0000-4000-8000-000000000001";
const DRAW = "Draw four cards.";
const TITLE = "A card you own in place of Rhystic Study";
const ITEM = "Replace with a card I own…";

type Proposal = Extract<SubstituteAnswer, { kind: "proposed" }>;
const PROPOSAL: Proposal = {
  kind: "proposed",
  deckVersion: 7,
  ruleVersion: 1,
  bracket: 2,
  missing: {
    manaValue: 3,
    jobs: [
      { role: "cardDraw", line: "You may draw a card." },
      { role: "protection", line: "Hexproof" },
    ],
  },
  substitutes: [
    {
      scryfallId: INSIGHT_ID,
      name: "Insight",
      typeLine: "Sorcery",
      manaValue: 4,
      availability: "considering",
      sharedJobs: [{ role: "cardDraw", line: DRAW }],
    },
  ],
  combos: { state: "checked", heldBack: [] },
  drops: { shown: [], total: 0 },
  ownedCards: 40,
  ownedCardsRead: 40,
};
const NOTHING: Proposal = { ...PROPOSAL, substitutes: [] };

type Answer = readonly [status: number, body?: JsonBodyType];
interface Served {
  /** The answer of each question, the last one repeated. */
  readonly answers?: readonly SubstituteAnswer[];
  readonly questionRefusal?: number;
  readonly swapRefusal?: Answer;
  readonly undos?: readonly Answer[];
  /** What the swap's answer waits for. */
  readonly held?: Promise<void>;
}
type Sent = { readonly to: string; readonly body?: unknown };

function serves({
  answers = [PROPOSAL],
  questionRefusal,
  swapRefusal,
  undos = [[200, { kept: [] }]],
  held = Promise.resolve(),
}: Served = {}): Sent[] {
  const sent: Sent[] = [];
  const nextAnswer = inTurn(answers);
  const nextUndo = inTurn(undos);
  const base = "*/api/decks/deck-a";
  server.use(
    http.post(`${base}/completion/substitute`, async ({ request }) => {
      sent.push({ to: "ask", body: await request.json() });
      return questionRefusal === undefined
        ? HttpResponse.json(nextAnswer())
        : HttpResponse.json({}, { status: questionRefusal });
    }),
    http.post<never, { snapshotName: string }>(
      `${base}/change-sets`,
      async ({ request }) => {
        const body = await request.json();
        sent.push({ to: "swap", body });
        await held;
        if (swapRefusal)
          return HttpResponse.json(swapRefusal[1], { status: swapRefusal[0] });
        const answer: ChangeSetAnswer = {
          id: "set-1",
          kind: "substitute",
          appliedAt: "2026-12-27T09:00:00.000Z",
          version: 8,
          snapshotName: body.snapshotName,
          lines: [],
        };
        return HttpResponse.json(answer, { status: 201 });
      }
    ),
    http.post(`${base}/change-sets/set-1/revert`, async ({ request }) => {
      sent.push({ to: "undo", body: await request.json() });
      const [status, body] = nextUndo() ?? [500];
      return HttpResponse.json(body, { status });
    }),
    http.get(base, () => {
      sent.push({ to: "read deck" });
      return HttpResponse.json({ ...emptyApiDeck("deck-a", "A"), version: 8 });
    })
  );
  return sent;
}

/** Answers each call with the next value, and the last one again after that. */
function inTurn<Value>(values: readonly Value[]): () => Value | undefined {
  let calls = 0;
  return () => {
    const value = values[Math.min(calls, values.length - 1)];
    calls += 1;
    return value;
  };
}

const steps = (sent: readonly Sent[]) => sent.map(({ to }) => to);

function openDeck(cards: DeckCard[] = [STUDY], overrides: Partial<Deck> = {}) {
  const deck = apiDeckToStoreDeck({ ...emptyApiDeck("deck-a", "A") });
  useDeckStore.setState({
    activeDeckId: "deck-a",
    decks: {
      "deck-a": {
        ...deck,
        format: "commander",
        commander: BOSS,
        cards,
        version: 7,
        ...overrides,
      },
    },
  });
}

/** The open deck's rows, as the editor lists them. */
function Rows() {
  const deck = useDeckStore((state) => state.decks["deck-a"]);
  return deck?.cards.map((card) => (
    <div key={card.id} data-deck-card={card.id}>
      <CardListItem card={card} />
    </div>
  ));
}

const show = (locale?: TestLocale) =>
  renderWithProviders(<Rows />, { session: PLAYER, locale });
const openMenu = async (name = "More actions for Rhystic Study") => {
  await userEvent.click(screen.getByRole("button", { name }));
  return screen.findByRole("menu");
};
const openDialog = async () => {
  show();
  await openMenu();
  await userEvent.click(screen.getByRole("menuitem", { name: ITEM }));
  return screen.findByRole("dialog", { name: TITLE });
};
const press = async (name: string) =>
  userEvent.click(await screen.findByRole("button", { name }));

beforeAll(() => substituteDialogCode.load());
beforeEach(() => {
  useCollectionStore.setState({ collectionCards: {}, collectionCardsFoil: {} });
  openDeck();
});

// A dialog that leaves after a swap reads the open deck again: with none open, not into the next test.
afterEach(() => useDeckStore.setState({ activeDeckId: null, decks: {} }));

describe("the menu item of a deck row", () => {
  const isOffered = async (card: DeckCard = STUDY) => {
    show();
    await openMenu(`More actions for ${card.name}`);
    return screen.queryByRole("menuitem", { name: ITEM }) !== null;
  };
  const own = (name: string, quantity = 1) =>
    useCollectionStore.setState({
      collectionCards: {
        another: {
          id: "row",
          scryfallId: "another-printing",
          name,
          quantity,
          foil: false,
          condition: null,
          acquiredAt: null,
          price: null,
          imageUri: "",
          createdAt: new Date(0),
        },
      },
    });

  it("is there for a card the player does not own", async () => {
    own("Another Card");
    expect(await isOffered()).toBe(true);
  });

  it("is absent once the card is owned, in any printing (2.3)", async () => {
    own("Rhystic Study");
    expect(await isOffered()).toBe(false);
  });

  it("is there while a copy of a row lacks", async () => {
    openDeck([{ ...STUDY, quantity: 2 }]);
    own("Rhystic Study");
    expect(await isOffered()).toBe(true);
  });

  it.each<[string, DeckCard, Partial<Deck>]>([
    ["a basic land", { ...STUDY, typeLine: "Basic Land — Island" }, {}],
    ["a card out of the main deck", { ...STUDY, zone: "maybeboard" }, {}],
    ["a deck of another format", STUDY, { format: "modern" }],
    ["a deck without a commander", STUDY, { commander: null }],
  ])("is absent for %s", async (_case, card, deck) => {
    openDeck([card], deck);
    expect(await isOffered(card)).toBe(false);
  });
});

describe("the owned cards proposed", () => {
  it("say what both cards do by their own texts, and what would be lost", async () => {
    const sent = serves();

    const dialog = await openDialog();

    const option = await within(dialog).findByRole("listitem", {
      name: (_name, element) => element.textContent.startsWith("Insight"),
    });
    expect(option).toHaveTextContent(
      "Sorcery · Mana value 4, against 3 for Rhystic Study"
    );
    expect(option).toHaveTextContent("In this deck's Considering");
    expect(option).toHaveTextContent(`Does the same job: Card draw${DRAW}`);
    expect(option).toHaveTextContent("Does not do: Protection");
    expect(dialog).toHaveTextContent("You may draw a card.");
    expect(dialog).toHaveTextContent(
      "That does not say it is as strong: the choice is yours."
    );
    expect(sent).toEqual([{ to: "ask", body: { cardId: "row-study" } }]);
  });

  it("read in French", async () => {
    serves();
    show("fr");
    await userEvent.click(
      screen.getByRole("button", { name: "Plus d’actions pour Rhystic Study" })
    );
    await userEvent.click(
      await screen.findByRole("menuitem", {
        name: "Remplacer par une carte que je possède…",
      })
    );

    expect(
      await screen.findByRole("button", { name: "Prendre Insight" })
    ).toBeEnabled();
    expect(screen.getByRole("dialog")).toHaveTextContent(
      "Fait le même travail : Pioche"
    );
  });

  it("say that combos were not checked, and that part of the collection was not read", async () => {
    serves({
      answers: [
        {
          ...PROPOSAL,
          combos: { state: "notChecked", heldBack: [] },
          ownedCards: 900,
          ownedCardsRead: 750,
        },
      ],
    });

    const dialog = await openDialog();

    expect(
      await within(dialog).findByText(/^Two-card combos were not checked/)
    ).toBeVisible();
    expect(dialog).toHaveTextContent("750 of your 900 different cards");
  });
});

describe("a card with no owned substitute says so (9.4)", () => {
  const drops: Proposal["drops"] = {
    total: 1,
    shown: [
      {
        scryfallId: "x",
        name: "Necropotence",
        reason: { rule: "gameChangerLimit", limit: 0 },
      },
    ],
  };
  it.each<[string, SubstituteAnswer, RegExp]>([
    ["no card does the job", NOTHING, /^No card you own does this job/],
    [
      "a rule keeps them out",
      { ...NOTHING, drops },
      /^A rule keeps out the cards you own that do this job/,
    ],
    [
      "the card has no job we read",
      { ...NOTHING, missing: { manaValue: 3, jobs: [] } },
      /^We find none of the jobs we look for in Rhystic Study's text/,
    ],
    [
      "the collection is empty",
      { ...NOTHING, ownedCards: 0, ownedCardsRead: 0 },
      /^Your collection is empty/,
    ],
    ["the card is owned", { kind: "owned" }, /^You already own Rhystic Study/],
  ])("because %s", async (_case, answer, words) => {
    serves({ answers: [answer] });

    const dialog = await openDialog();

    expect(await within(dialog).findByText(words)).toBeVisible();
    expect(screen.queryByRole("button", { name: /^Swap in/ })).toBeNull();
  });

  it.each([
    [401, "Your session has ended."],
    [404, "Rhystic Study is not in the saved main deck."],
    [422, "Only a Commander deck with its commander has this."],
    [429, "Too many requests for now."],
    [503, "Too many requests for now."],
    [500, "Your collection could not be read."],
  ])("or why it cannot be told, for a %i", async (questionRefusal, words) => {
    const sent = serves({ questionRefusal });

    await openDialog();

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    await press("Try again");
    await waitFor(() => expect(steps(sent)).toEqual(["ask", "ask"]));
  });
});

describe("the swap", () => {
  it("is one press on the version reviewed, and says where both cards are", async () => {
    const sent = serves();
    await openDialog();

    await press("Swap in Insight");

    expect(
      await screen.findByText(
        "Insight is in the deck in place of Rhystic Study. Rhystic Study is in this deck's Considering."
      )
    ).toHaveFocus();
    expect(sent.at(-1)).toEqual({
      to: "swap",
      body: {
        kind: "substitute",
        expectedVersion: 7,
        ruleVersion: 1,
        snapshotName: expect.stringMatching(
          /^Before swap · \d{4}-\d\d-\d\d \d\d:\d\d UTC$/
        ),
        cardId: "row-study",
        scryfallId: INSIGHT_ID,
      },
    });
    expect(screen.queryByRole("button", { name: /^Swap in/ })).toBeNull();
  });

  it("is undone in one press, and the cards are proposed again", async () => {
    const sent = serves();
    await openDialog();
    await press("Swap in Insight");

    await press("Undo the swap");

    expect(
      await screen.findByText("Undone: the deck is back as it was saved.")
    ).toHaveFocus();
    expect(sent.find(({ to }) => to === "undo")?.body).toEqual({
      expectedVersion: 8,
    });
    expect(
      await screen.findByRole("button", { name: "Swap in Insight" })
    ).toBeEnabled();
  });

  it("says what an undo does to a deck changed since, and does it on the next press", async () => {
    const preview = {
      version: 9,
      moves: [
        { name: "Rhystic Study", from: 1, to: 0, inConsidering: true },
        { name: "Rhystic Study", from: 1, to: 2 },
      ],
      kept: [{ name: "Insight", why: "edited" }],
    };
    const sent = serves({
      undos: [
        [409, { preview }],
        [200, { kept: preview.kept }],
      ],
    });
    await openDialog();
    await press("Swap in Insight");
    await press("Undo the swap");

    const words = await screen.findByRole("alert");
    expect(words).toHaveTextContent("Rhystic Study, in Considering: 1 → 0");
    expect(words).toHaveTextContent("Rhystic Study: 1 → 2");
    expect(words).toHaveTextContent("Insight stays, because you have changed");
    await press("Undo anyway");

    expect(
      await screen.findByText(/^Undone, except for the cards you have changed/)
    ).toBeVisible();
    expect(sent.findLast(({ to }) => to === "undo")?.body).toEqual({
      expectedVersion: 9,
    });
  });

  it("shows the deck as stored once the dialog closes, with the focus on the new card's row", async () => {
    const sent = serves();
    const stored = aDeckCard({ id: "row-insight", name: "Insight" });
    server.use(
      http.get("*/api/decks/deck-a", () => {
        sent.push({ to: "read deck" });
        return HttpResponse.json({
          ...emptyApiDeck("deck-a", "A"),
          version: 8,
          cards: [{ ...stored, deckId: "deck-a", notes: null }],
        });
      })
    );
    await openDialog();
    await press("Swap in Insight");
    await screen.findByRole("button", { name: "Undo the swap" });
    expect(steps(sent)).toEqual(["ask", "swap"]);

    await userEvent.keyboard("{Escape}");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(steps(sent)).toEqual(["ask", "swap", "read deck"]);
    expect(
      useDeckStore.getState().decks["deck-a"]?.cards.map(({ name }) => name)
    ).toEqual(["Insight"]);
    await waitFor(() =>
      expect(
        document.activeElement?.closest("[data-deck-card]")
      ).toHaveAttribute("data-deck-card", "row-insight")
    );
  });

  it("does not read the deck again when nothing was written, and gives the focus back", async () => {
    const sent = serves();
    await openDialog();
    await screen.findByRole("button", { name: "Swap in Insight" });

    await press("Close");

    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(steps(sent)).toEqual(["ask"]);
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: "More actions for Rhystic Study" })
      ).toHaveFocus()
    );
  });

  it("stays open while it is written, and is sent once on a double click", async () => {
    const saved = Promise.withResolvers<void>();
    const sent = serves({ held: saved.promise });
    await openDialog();

    await userEvent.dblClick(
      await screen.findByRole("button", { name: "Swap in Insight" })
    );
    expect(
      await screen.findByText("Saving the deck, then swapping the cards.")
    ).toHaveRole("status");
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("dialog")).toBeVisible();

    saved.resolve();
    await screen.findByRole("button", { name: "Undo the swap" });
    expect(steps(sent)).toEqual(["ask", "swap"]);
  });

  it.each<[number, JsonBodyType, RegExp, boolean]>([
    [409, {}, /^The deck has changed since these cards were proposed/, true],
    [422, { items: [] }, /^Nothing was swapped: Insight no longer fits/, true],
    [424, { items: [] }, /^Nothing was swapped: Scryfall gave no data/, false],
    [429, {}, /^The swap did not go through\. Try again\./, false],
    [401, {}, /^Your session has ended, so nothing was swapped/, false],
  ])(
    "says why it wrote nothing, for a %i",
    async (status, body, words, asksAgain) => {
      serves({ swapRefusal: [status, body] });
      await openDialog();

      await press("Swap in Insight");

      expect(await screen.findByRole("alert")).toHaveTextContent(words);
      expect(
        screen.queryByRole("button", { name: "Look again" }) !== null
      ).toBe(asksAgain);
    }
  );

  it("asks again when its answer is lost, since the card may be in", async () => {
    const sent = serves({ swapRefusal: [500, {}] });
    await openDialog();

    await press("Swap in Insight");

    expect(
      await screen.findByText(
        /^We could not check whether the cards were swapped/
      )
    ).toHaveFocus();
    await waitFor(() => expect(steps(sent)).toEqual(["ask", "swap", "ask"]));
  });
});
