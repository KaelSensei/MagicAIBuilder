/**
 * Adding the whole proposal in one click, with a way back (I-76 slices 8 and 9, requirements 7.2,
 * 8.1 and 8.2). The page is the real one; the deck's routes are served by MSW, which keeps every write
 * in the order it came. What the server checks and stores is pinned by the route's own tests.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import type {
  ChangeSetAnswer,
  RevertibleAnswer,
} from "@/lib/deck/change-set/change-set-answer";
import type {
  CompletionAnswer,
  CompletionAnswerLine,
} from "@/lib/deck/completion-answer";
import { useDeckStore } from "@/lib/deck/store";
import { printingRuleWasSaved } from "@/lib/printing/ask-printing-rule";
import type { RuledPrintingsAnswer } from "@/lib/printing/ruled-printing";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckCompletion } from "./DeckCompletion";

/** A player who saved no printing rule. */
const NO_RULE: RuledPrintingsAnswer = { hasRule: false, printings: [] };
/** A rule that chose a printing of Island. */
const RULED_ISLAND: RuledPrintingsAnswer = {
  hasRule: true,
  printings: [
    {
      name: "Island",
      columns: {
        scryfallId: "ruled-island",
        imageUri: "",
        artCropUri: "",
        price: null,
        priceEur: null,
        printingSource: "rule",
      },
    },
  ],
};

const server = setupMsw(noPrintingRule);

const STONE = {
  scryfallId: "00000000-0000-4000-8000-000000000001",
  name: "Mind Stone",
};
const OPT = { scryfallId: "00000000-0000-4000-8000-000000000002", name: "Opt" };
const ISLAND_ID = "00000000-0000-4000-8000-000000000003";
const CHANGE_SETS = "*/api/decks/deck-1/change-sets";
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

/** Two cards and 18 basics, for version 7 of a deck. */
function aProposal(
  overrides: Partial<CompletionAnswer> = {}
): CompletionAnswer {
  const figures = { averageManaValue: 3, gameChangers: 0 };
  return {
    deckName: "Talrand",
    deckVersion: 7,
    deck: aDeck(),
    alternativeCards: [],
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
  basicLands: { split: "evenly", basics: [] },
};

const NOTHING_KEPT = { kept: [] };
const LAST_ADD: RevertibleAnswer = {
  changeSet: {
    id: "set-0",
    kind: "completion",
    appliedAt: "2026-12-20T18:05:00.000Z",
    version: 6,
    snapshotName: "Before completion · 2026-12-20 18:05 UTC",
    lines: [
      { name: "Mind Stone", from: 0, to: 1 },
      { name: "Plains", from: 4, to: 12 },
    ],
  },
  preview: {
    version: 7,
    moves: [{ name: "Mind Stone", from: 1, to: 0 }],
    kept: [],
  },
};

/** An answer of a route: its status, and its body when it has one. */
type Answer = readonly [status: number, body?: JsonBodyType];

interface Served {
  /** The proposal of each read, the last one repeated. */
  readonly proposals?: readonly CompletionAnswer[];
  /** What the add's answer waits for, to keep the page at work. */
  readonly held?: Promise<void>;
  /** The refusal of the add; without one, it answers the change set. */
  readonly refusal?: Answer;
  /** The answer of each undo, the last one repeated. */
  readonly undos?: readonly Answer[];
  /** The change set each read of the newest finds, the last one repeated. */
  readonly newest?: readonly (RevertibleAnswer | null)[];
}

/** What reached the deck's routes, in order. */
type Sent = { readonly to: string; readonly body?: unknown };

/** Answers each call with the next value, and the last one again after that. */
function inTurn<Value>(values: readonly Value[]): () => Value | undefined {
  let calls = 0;
  return () => {
    const value = values[Math.min(calls, values.length - 1)];
    calls += 1;
    return value;
  };
}

/** Serves the page, and keeps what it wrote. */
function serves({
  proposals = [aProposal()],
  held = Promise.resolve(),
  refusal,
  undos = [[200, NOTHING_KEPT]],
  newest = [null],
}: Served = {}): Sent[] {
  const sent: Sent[] = [];
  const nextProposal = inTurn(proposals);
  const nextUndo = inTurn(undos);
  const nextNewest = inTurn(newest);
  server.use(
    http.get("*/api/decks/deck-1/completion", () =>
      HttpResponse.json(nextProposal())
    ),
    http.get(CHANGE_SETS, () => HttpResponse.json({ newest: nextNewest() })),
    http.post<never, { snapshotName: string; expectedVersion: number }>(
      CHANGE_SETS,
      async ({ request }) => {
        const body = await request.json();
        sent.push({ to: "add", body });
        await held;
        if (refusal)
          return HttpResponse.json(refusal[1], { status: refusal[0] });
        const answer: ChangeSetAnswer = {
          id: "set-1",
          kind: "completion",
          appliedAt: "2026-12-27T09:00:00.000Z",
          version: body.expectedVersion + 1,
          snapshotName: body.snapshotName,
          lines: [],
        };
        return HttpResponse.json(answer, { status: 201 });
      }
    ),
    http.post(
      `${CHANGE_SETS}/:changeSetId/revert`,
      async ({ request, params }) => {
        const body = await request.json();
        sent.push({ to: `undo ${String(params.changeSetId)}`, body });
        const [status, answer] = nextUndo() ?? [500];
        return HttpResponse.json(answer, { status });
      }
    )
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
  it("sends every line at once on the version the proposal was made from, and no card data (8.1)", async () => {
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
    expect(sent).toEqual([
      {
        to: "add",
        body: {
          kind: "completion",
          expectedVersion: 7,
          ruleVersion: 4,
          snapshotName: expect.stringMatching(SNAPSHOT_NAME),
          cards: [STONE.scryfallId, OPT.scryfallId],
          basics: [
            { name: "Plains", count: 8 },
            { name: "Island", count: 10 },
          ],
        },
      },
    ]);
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
    expect(sent[0]?.body).toMatchObject({
      snapshotName: expect.stringMatching(/^Avant complétion · .* UTC$/),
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
    expect(steps(sent)).toEqual(["add"]);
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
      waitFor(() => expect(steps(sent)).toHaveLength(2), { timeout: 300 })
    ).rejects.toThrow();
    expect(steps(sent)).toEqual(["add"]);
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
});

describe("when the whole proposal cannot be added", () => {
  it("asks to sign in again when the session has ended", async () => {
    serves({ refusal: [401, {}] });
    open();

    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your session has ended. Sign in again, then add the cards."
    );
    expect(await button(ADD_ALL)).toBeEnabled();
  });

  it("names the cards and basic lands whose data does not come back", async () => {
    serves({ refusal: [424, { items: [OPT.scryfallId, "Island"] }] });
    open();

    await press(ADD_ALL);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Nothing was added: Scryfall gave no data for Opt, Island\./
    );
    expect(await button(ADD_ALL)).toBeEnabled();
  });

  it.each([
    [
      "one card",
      [OPT.scryfallId],
      "Nothing was added: Opt no longer fits this deck, or is no longer in your collection.",
    ],
    [
      "several cards",
      [STONE.scryfallId, OPT.scryfallId],
      "Nothing was added: these cards no longer fit this deck, or are no longer in your collection: Mind Stone, Opt.",
    ],
    [
      "the whole",
      [],
      "Nothing was added: the proposal no longer fits this deck.",
    ],
  ])(
    "names %s that no longer fits, and offers a new proposal",
    async (_case, items, words) => {
      serves({ refusal: [422, { items }] });
      open();

      await press(ADD_ALL);

      expect(await screen.findByRole("alert")).toHaveTextContent(words);
      expect(screen.queryByText(/^Added to the deck/)).toBeNull();
      expect(await button("Make a new proposal")).toHaveFocus();
    }
  );

  it("says so when the server refuses, and can be tried again", async () => {
    serves({ refusal: [429, {}] });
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
      server.use(
        http.post(CHANGE_SETS, () => {
          sent.push({ to: "add" });
          return answer();
        })
      );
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
      expect(steps(sent).filter((to) => to === "add")).toHaveLength(1);
      expect(screen.queryByRole("alert")).toBeNull();
    }
  );

  it("says the deck changed, writes nothing, and offers a new proposal (409)", async () => {
    serves({
      refusal: [409, {}],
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
  it("takes the change set back, says so, and proposes again", async () => {
    const sent = serves();
    open();
    await press(ADD_ALL);
    expect(
      await screen.findByText(
        /is in its History as "Before completion · .* UTC"\. Undo takes these cards back/
      )
    ).toBeInTheDocument();

    await press("Undo");

    const undone = await screen.findByText(
      "Undone: the deck is back as it was saved."
    );
    expect(undone).toHaveRole("status");
    expect(undone).toHaveFocus();
    // Only the deck this add left may be replaced.
    expect(sent.at(-1)).toEqual({
      to: "undo set-1",
      body: { expectedVersion: 8 },
    });
    expect(await button(ADD_ALL)).toBeEnabled();
    expect(await button("Add Mind Stone")).toBeEnabled();

    await press(ADD_ALL);

    expect(await screen.findByText(/^Added to the deck/)).toBeInTheDocument();
    expect(screen.queryByText(/^Undone/)).toBeNull();
  });

  it("undoes nothing on a deck changed since before the player read what it would do", async () => {
    const preview = {
      version: 11,
      moves: [
        { name: "Mind Stone", from: 1, to: 0 },
        { name: "Island", from: 12, to: 2 },
      ],
      kept: [{ name: "Opt", why: "edited" }],
    };
    const sent = serves({
      undos: [
        [409, { preview }],
        [200, { kept: preview.kept }],
      ],
    });
    open();
    await press(ADD_ALL);

    await press("Undo");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(
      /^The deck has changed since, so nothing is undone yet\. Your other changes will stay\./
    );
    expect(
      within(alert)
        .getAllByRole("listitem")
        .map(({ textContent }) => textContent)
    ).toEqual([
      "Mind Stone: 1 → 0",
      "Island: 12 → 2",
      "Opt stays, because you have changed it since.",
    ]);
    const confirm = await button("Take these cards back");
    expect(confirm).toHaveFocus();

    await userEvent.click(confirm);

    expect(
      await screen.findByText(
        "Undone, except for the cards you have changed since: Opt."
      )
    ).toHaveFocus();
    expect(sent.at(-1)).toEqual({
      to: "undo set-1",
      body: { expectedVersion: 11 },
    });
  });

  it("does not say the deck is as it was saved when later changes are kept", async () => {
    const preview = {
      version: 9,
      moves: [{ name: "Opt", from: 1, to: 0 }],
      kept: [],
    };
    serves({
      undos: [
        [409, { preview }],
        [200, NOTHING_KEPT],
      ],
    });
    open();
    await press(ADD_ALL);
    await press("Undo");

    await press("Take these cards back");

    expect(
      await screen.findByText(/your later changes are kept\.$/)
    ).toHaveFocus();
    expect(screen.queryByText(/as it was saved/)).toBeNull();
  });

  it("offers a new proposal when nothing is left to take back", async () => {
    const preview = { version: 9, moves: [], kept: [] };
    serves({ undos: [[409, { preview }]] });
    open();
    await press(ADD_ALL);

    await press("Undo");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The deck has changed since, and nothing is left to take back."
    );
    expect(await button("Make a new proposal")).toHaveFocus();
  });

  it.each<[string, () => Response]>([
    ["no answer comes", () => HttpResponse.error()],
    // The route reads the deck back after its transaction: a failure there answers 500.
    ["the server fails", () => HttpResponse.json({}, { status: 500 })],
  ])(
    "does not say whether the cards are out when %s, and reads the deck again",
    async (_case, answer) => {
      serves();
      server.use(http.post(`${CHANGE_SETS}/set-1/revert`, answer));
      open();
      await press(ADD_ALL);

      await press("Undo");

      expect(
        await screen.findByText(
          /^We could not check whether the undo went through, so your deck is read again\./
        )
      ).toHaveFocus();
      expect(await button(ADD_ALL)).toBeEnabled();
    }
  );

  it.each([
    [
      "asks to sign in again when the session has ended",
      401,
      /^Your session has ended, so nothing was undone\./,
      "Undo",
    ],
    [
      "says that the change is no longer on record",
      404,
      /^This change is no longer on record, so nothing was undone\./,
      "Make a new proposal",
    ],
    [
      "says when it was refused, and can be tried again",
      429,
      /^The undo did not go through\. Try again\./,
      "Undo",
    ],
  ])("%s", async (_case, status, words, next) => {
    serves({ undos: [[status, {}]] });
    open();
    await press(ADD_ALL);

    await press("Undo");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(words);
    expect(alert).toHaveTextContent(
      /You can also restore "Before completion · .* UTC" from the deck's History: the later changes will be lost\.$/
    );
    expect(await button(next)).toHaveFocus();
    expect(screen.getByText(/^Added to the deck/)).toBeInTheDocument();
  });
});

describe("the add of an earlier visit (8.2)", () => {
  const lastAdd = () =>
    screen.findByRole("region", {
      name: /^Last cards added from your collection, Dec 20, 2026/,
    });

  it("is shown with its cards, and taken back on the version it left", async () => {
    const sent = serves({ newest: [LAST_ADD, null] });
    open();
    expect(await lastAdd()).toHaveTextContent("Mind Stone, Plains ×8");

    await press("Take back this last addition");

    expect(await screen.findByText(/^Undone/)).toHaveFocus();
    expect(sent).toEqual([{ to: "undo set-0", body: { expectedVersion: 6 } }]);
    await waitFor(() =>
      expect(screen.queryByRole("region", { name: /^Last cards/ })).toBeNull()
    );
  });

  it("shows what taking it back does to a deck changed since, before anything goes", async () => {
    const sent = serves({
      newest: [LAST_ADD],
      undos: [
        [409, { preview: LAST_ADD.preview }],
        [200, NOTHING_KEPT],
      ],
    });
    open();

    await press("Take back this last addition");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Mind Stone: 1 → 0"
    );
    await press("Take these cards back");
    await screen.findByText(/^Undone/);
    expect(sent.at(-1)?.body).toEqual({ expectedVersion: 7 });
  });

  it("shows the last swap for an owned card too, and takes it back (9.3)", async () => {
    const lastSwap: RevertibleAnswer = {
      ...LAST_ADD,
      changeSet: {
        ...LAST_ADD.changeSet,
        kind: "substitute",
        lines: [
          { name: "Rhystic Study", from: 1, to: 0 },
          { name: "Rhystic Study", from: 0, to: 1, inConsidering: true },
          { name: "Insight", from: 0, to: 1 },
        ],
      },
    };
    const sent = serves({ newest: [lastSwap, null] });
    open();

    expect(
      await screen.findByRole("region", {
        name: /^Last swap for a card you own, Dec 20, 2026/,
      })
    ).toHaveTextContent("Insight in place of Rhystic Study");
    await press("Take back this swap");

    expect(await screen.findByText(/^Undone/)).toHaveFocus();
    expect(sent).toEqual([{ to: "undo set-0", body: { expectedVersion: 6 } }]);
  });

  it("gives way to the page's own add", async () => {
    serves({ newest: [LAST_ADD] });
    open();
    await lastAdd();

    await press(ADD_ALL);

    expect(await button("Undo")).toBeEnabled();
    expect(screen.queryByRole("region", { name: /^Last cards/ })).toBeNull();
  });

  it("does not keep the page from proposing when it cannot be read", async () => {
    serves();
    server.use(
      http.get(CHANGE_SETS, () => HttpResponse.json({}, { status: 500 }))
    );
    open();

    expect(await button(ADD_ALL)).toBeEnabled();
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("after cards were added one by one", () => {
  /** A row as the server stores it: one sent without a reason is `legacy`. */
  const SentRow = z.object({
    name: z.string(),
    quantity: z.number(),
    scryfallId: z.string(),
    printingSource: z.string().default("legacy"),
  });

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
      cards: [OPT.scryfallId],
      basics: [{ name: "Plains", count: 8 }],
    });
  });

  it.each([
    [
      "the printing its name found, without a rule",
      NO_RULE,
      ISLAND_ID,
      "legacy",
    ],
    ["the printing of the player's rule", RULED_ISLAND, "ruled-island", "rule"],
  ])(
    "a basic land takes %s, and an owned card keeps its own",
    async (_, given, scryfallId, printingSource) => {
      const sent = serves();
      servesSingleWrites(sent, [8, 9]);
      const rows: unknown[] = [];
      server.use(
        http.post("/api/printings/resolve", () => HttpResponse.json(given)),
        http.post("*/api/decks/deck-1/cards", async ({ request }) => {
          rows.push(SentRow.parse(await request.json()));
          return HttpResponse.json({ id: "row-1" });
        })
      );
      printingRuleWasSaved();
      open();

      await press("Add Mind Stone");
      await screen.findByText("Mind Stone added to the deck");
      await press("Add Island ×10");
      await screen.findByText("Island ×10 added to the deck");

      expect(rows).toMatchObject([
        {
          name: "Mind Stone",
          scryfallId: STONE.scryfallId,
          printingSource: "owned",
        },
        { name: "Island", quantity: 10, scryfallId, printingSource },
      ]);
    }
  );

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
    const sent = serves({ refusal: [409, {}] });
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
    const sent = serves({ refusal: [409, {}] });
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
