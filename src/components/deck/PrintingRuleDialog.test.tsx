/**
 * Applying a printing rule to a deck, as the player meets it (I-57 slice 9, requirement 4): the
 * review, the checked lines that are written, the way back, and everything that can stop it.
 *
 * Sociable: the button, the dialog, the clients and the deck store are the real ones. MSW serves the
 * deck's routes; what the server decides is pinned by the routes' own tests.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse, type JsonBodyType } from "msw";
import { beforeEach, describe, expect, it } from "vitest";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import type {
  PrintingReviewAnswer,
  PrintingReviewLine,
} from "@/lib/deck/printing-review-answer";
import { useDeckStore } from "@/lib/deck/store";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { emptyApiDeck } from "@/test/in-memory-deck-api";
import { setupMsw } from "@/test/msw";
import { noDeckPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckPriceDisplay } from "./DeckPriceDisplay";

const DECK = "*/api/decks/deck-1";
const PREVIEW = `${DECK}/printings/preview`;
const APPLY = `${DECK}/printings/apply`;
const CHANGE_SETS = `${DECK}/change-sets`;
const REVERT = `${CHANGE_SETS}/set-1/revert`;
const SNAPSHOT_NAME =
  /^Before my printing rule · \d{4}-\d\d-\d\d \d\d:\d\d UTC$/;

const server = setupMsw(
  noDeckPrintingRule,
  http.get(DECK, () =>
    HttpResponse.json({
      ...emptyApiDeck("deck-1"),
      version: 8,
      // The panel, and so the dialog, is only there for a deck that holds a card.
      cards: [
        {
          ...aDeckCard({ price: 0.5 }),
          deckId: "deck-1",
          scryfallId: "new-Opt",
          isCommander: false,
          isPartner: false,
          zone: "main",
        },
      ],
    })
  ),
  http.get(CHANGE_SETS, () => HttpResponse.json({ newest: null }))
);

type LineChanges = {
  readonly current?: Partial<PrintingReviewLine["current"]>;
  readonly proposed?: Partial<PrintingReviewLine["proposed"]>;
};
const aLine = (
  name: string,
  { current, proposed }: LineChanges = {}
): PrintingReviewLine => ({
  cardId: `row-${name}`,
  name,
  quantity: 1,
  isPlayed: true,
  current: {
    source: "rule",
    imageUri: "",
    priceUsd: 9,
    details: {
      setCode: "lea",
      setName: "Limited Edition Alpha",
      collectorNumber: "270",
      treatments: [],
    },
    ...current,
  },
  proposed: {
    scryfallId: `new-${name}`,
    source: "rule",
    imageUri: "",
    priceUsd: 0.5,
    brokenExclusions: [],
    details: {
      setCode: "fdn",
      setName: "Foundations",
      collectorNumber: "12",
      treatments: ["borderless"],
    },
    ...proposed,
  },
});

type Ready = Extract<PrintingReviewAnswer, { readonly kind: "ready" }>;
const aReview = (overrides: Partial<Ready> = {}): Ready => ({
  kind: "ready",
  isDeckRule: false,
  deckVersion: 7,
  lines: [aLine("Opt"), aLine("Ring", { current: { source: "explicit" } })],
  followingCount: 0,
  undecided: [],
  kept: { usd: 1, pricedCount: 1, unpriced: [] },
  ...overrides,
});

const APPLIED: ChangeSetAnswer = {
  id: "set-1",
  kind: "printingRule",
  appliedAt: "2026-12-27T09:00:00.000Z",
  version: 8,
  snapshotName: "Before my printing rule · 2026-12-27 09:00 UTC",
  lines: [{ name: "Opt", from: 1, to: 1 }],
};

/** Serves a POST and returns the bodies it received. */
function answers(
  url: string,
  ...replies: readonly (readonly [number, JsonBodyType])[]
): unknown[] {
  const asked: unknown[] = [];
  server.use(
    http.post(url, async ({ request }) => {
      const text = await request.text();
      const [status, body] = replies[
        Math.min(asked.length, replies.length - 1)
      ] ?? [200, {}];
      asked.push(text === "" ? null : JSON.parse(text));
      return HttpResponse.json(body, { status });
    })
  );
  return asked;
}

const user = userEvent.setup();

/** Opens the dialog from the Deck Price panel. */
async function openDialog(locale: TestLocale = "en"): Promise<HTMLElement> {
  renderWithProviders(<DeckPriceDisplay />, { locale });
  await user.click(
    screen.getByRole("button", {
      name:
        locale === "en"
          ? "Apply my printing rule"
          : /^Appliquer ma règle d’édition/,
    })
  );
  return screen.findByRole("dialog");
}
const box = (name: string) => screen.findByRole("checkbox", { name });
const press = async (name: string | RegExp) =>
  user.click(await screen.findByRole("button", { name }));

function openDeck(id: string) {
  const deck = aDeck({ id, version: 7, cards: [aDeckCard({ price: 9 })] });
  useDeckStore.setState(
    {
      ...useDeckStore.getInitialState(),
      decks: { [id]: deck },
      activeDeckId: id,
    },
    true
  );
}

beforeEach(() => openDeck("deck-1"));

describe("the review", () => {
  it("shows both printings of each card in words, the player's own picks unchecked", async () => {
    answers(PREVIEW, [200, aReview()]);

    await openDialog();

    expect(await box("Opt")).toBeChecked();
    expect(await box("Ring")).not.toBeChecked();
    expect(await box("Ring")).toHaveAccessibleDescription(
      /Now Limited Edition Alpha \(LEA\) no\. 270 Ordinary version USD\s9\.00 You picked this printing\. With your rule Foundations \(FDN\) no\. 12 Borderless USD\s0\.50 Chosen by your rule\./
    );
  });

  it.each([
    [true, 1],
    [false, 0],
  ])("says when the rule is the deck's own (%s)", async (isDeckRule, count) => {
    answers(PREVIEW, [200, aReview({ isDeckRule })]);
    const dialog = await openDialog();
    await box("Opt");
    expect(
      within(dialog).queryAllByText(/follows a printing rule of its own/)
    ).toHaveLength(count);
  });

  it("says that a printing without a recorded reason may be the player's pick, and only then", async () => {
    answers(PREVIEW, [
      200,
      aReview({ lines: [aLine("Opt", { current: { source: "legacy" } })] }),
    ]);

    const dialog = await openDialog();

    expect(await box("Opt")).toBeChecked();
    expect(dialog).toHaveTextContent(/so you may have picked it yourself/);
    expect(dialog).toHaveTextContent(/Reason not recorded/);
  });

  it("follows the checked cards with the deck's price and the button", async () => {
    answers(PREVIEW, [200, aReview()]);
    const dialog = await openDialog();
    await box("Opt");

    expect(dialog).toHaveTextContent(/Deck price nowUSD\s19\.00/);
    expect(dialog).toHaveTextContent(/With the checked cardsUSD\s10\.50/);
    await user.click(await box("Ring"));
    expect(dialog).toHaveTextContent(/With the checked cardsUSD\s2\.00/);
    expect(
      screen.getByRole("button", { name: "Change 2 cards" })
    ).toBeVisible();

    const asked = answers(APPLY, [500, {}]);
    await press("Uncheck all");
    await press("Check at least one card");
    expect(asked).toEqual([]);
    await press("Check all");
    expect(await box("Ring")).toBeChecked();
  });

  it("names the cards without a price, and never shows an unknown price as zero", async () => {
    answers(PREVIEW, [
      200,
      aReview({
        lines: [
          aLine("Opt", {
            current: { priceUsd: null, details: null },
            proposed: {
              priceUsd: null,
              source: "fallback",
              brokenExclusions: ["promo"],
            },
          }),
        ],
        kept: { usd: 0, pricedCount: 0, unpriced: ["Bolt"] },
      }),
    ]);

    const dialog = await openDialog();
    await box("Opt");

    expect(dialog).toHaveTextContent(
      /Deck price nowUnknownWith the checked cardsUnknown/
    );
    expect(dialog).toHaveTextContent(
      "No known price, so not counted: Opt, Bolt."
    );
    expect(dialog).toHaveTextContent("Printed only in what you leave out");
    expect(dialog).toHaveTextContent("Scryfall did not say which set");
    expect(dialog).not.toHaveTextContent(/USD\s0/);
  });

  it("says what it leaves as it is, and why", async () => {
    answers(PREVIEW, [
      200,
      aReview({
        lines: [],
        followingCount: 3,
        undecided: [
          { name: "Silent", why: "unavailable" },
          { name: "Digital", why: "none" },
          { name: "Island", why: "twin" },
          { name: "Far", why: "overLimit" },
        ],
      }),
    ]);

    const dialog = await openDialog();

    expect(
      await screen.findByText("Your rule changes nothing in this deck.")
    ).toBeVisible();
    for (const words of [
      "3 cards already have the printing your rule chooses.",
      "Scryfall gave no answer for this card, which stays as it is: Silent.",
      "This card has no paper printing and stays as it is: Digital.",
      /another line of the deck has the printing your rule chooses: Island\./,
      /more than 300 different cards\. This one was not looked at: Far\./,
    ]) {
      expect(dialog).toHaveTextContent(words);
    }
    expect(screen.getByRole("button", { name: "Look again" })).toBeVisible();
  });
});

describe("a player without a rule", () => {
  it("is led to Settings", async () => {
    answers(PREVIEW, [200, { kind: "noRule" }]);

    await openDialog();

    expect(
      await screen.findByRole("link", { name: "Choose my printing rule" })
    ).toHaveAttribute("href", expect.stringContaining("/settings/printings"));
  });

  it("reads what a rule is as a guest, with the way to an account, and nothing is asked", async () => {
    openDeck(GUEST_DECK_ID);

    const dialog = await openDialog();

    expect(dialog).toHaveTextContent(/A printing rule says which version/);
    expect(
      within(dialog).getByRole("link", { name: "Sign in" })
    ).toHaveAttribute("href", expect.stringContaining("/auth/signin"));
    expect(
      within(dialog).getByRole("link", { name: "Create account" })
    ).toBeVisible();
  });
});

describe("a review that does not come", () => {
  it.each([
    [429, /That was a lot of requests/],
    [500, /Something went wrong/],
  ])("says why for a %i, and can be asked again", async (status, words) => {
    answers(PREVIEW, [status, {}], [200, aReview()]);
    await openDialog();
    expect(await screen.findByRole("alert")).toHaveTextContent(words);

    await press("Look again");

    expect(await box("Opt")).toBeChecked();
  });

  it("offers to sign in when the session has ended", async () => {
    answers(PREVIEW, [401, {}]);

    await openDialog();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Your session has ended/
    );
    expect(screen.getByRole("link", { name: "Sign in" })).toBeVisible();
  });
});

describe("applying it", () => {
  it("sends the ids of the checked cards only, says what changed, and can undo it", async () => {
    const reviews = answers(PREVIEW, [200, aReview()]);
    const asked = answers(APPLY, [201, APPLIED]);
    const undone = answers(REVERT, [200, { kept: [] }]);
    const dialog = await openDialog();

    await press("Change 1 card");

    const news = await screen.findByText("1 card has its new printing.");
    expect(asked).toEqual([
      {
        expectedVersion: 7,
        snapshotName: expect.stringMatching(SNAPSHOT_NAME),
        lines: [{ cardId: "row-Opt", scryfallId: "new-Opt" }],
      },
    ]);
    expect(news).toHaveFocus();
    expect(dialog).toHaveTextContent(APPLIED.snapshotName ?? "");
    // The builder shows the saved deck, and its own Undo takes the change back too.
    const { decks, undoStack } = useDeckStore.getState();
    expect(decks["deck-1"]?.version).toBe(8);
    expect(undoStack).toEqual([
      { type: "CHANGE_SET", deckId: "deck-1", changeSetId: "set-1" },
    ]);

    await press("Undo");

    expect(
      await screen.findByText(
        "Undone: the cards have their former printing back."
      )
    ).toHaveFocus();
    expect(undone).toEqual([{ expectedVersion: 8 }]);
    expect(useDeckStore.getState().undoStack).toEqual([]);
    expect(await box("Opt")).toBeChecked();
    expect(reviews).toHaveLength(2);
  });

  it("asks to look again when the deck has changed, with the deck read again", async () => {
    answers(
      PREVIEW,
      [200, aReview()],
      [200, aReview({ deckVersion: 8, lines: [aLine("Later")] })]
    );
    answers(APPLY, [409, {}]);
    await openDialog();

    await press("Change 1 card");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /The deck has changed since this list was made, so nothing was written/
    );
    expect(useDeckStore.getState().decks["deck-1"]?.version).toBe(8);
    expect(useDeckStore.getState().undoStack).toEqual([]);
    await press("Look again");
    expect(await box("Later")).toBeChecked();
  });

  it.each([
    [422, { items: ["Opt"] }, /no longer chooses this printing for Opt/],
    [424, { items: ["Opt"] }, /Scryfall gave no answer for Opt/],
    [429, {}, /That was a lot of requests/],
    [401, {}, /Your session has ended/],
  ])(
    "says that nothing was written on a %i, and keeps the choices",
    async (status, body, words) => {
      answers(PREVIEW, [200, aReview()]);
      answers(APPLY, [status, body]);
      await openDialog();
      await user.click(await box("Ring"));

      await press("Change 2 cards");

      expect(await screen.findByRole("alert")).toHaveTextContent(words);
      expect(await box("Ring")).toBeChecked();
    }
  );

  it("reads the deck and the review again when the answer is lost", async () => {
    const reviews = answers(PREVIEW, [200, aReview()]);
    answers(APPLY, [500, {}]);
    await openDialog();

    await press("Change 1 card");

    expect(
      await screen.findByText(/We could not check whether the printings/)
    ).toHaveFocus();
    await waitFor(() => expect(reviews).toHaveLength(2));
    expect(useDeckStore.getState().decks["deck-1"]?.version).toBe(8);
  });
});

describe("taking it back later", () => {
  const lastTime = (kind: ChangeSetAnswer["kind"]) =>
    server.use(
      http.get(CHANGE_SETS, () =>
        HttpResponse.json({
          newest: {
            changeSet: { ...APPLIED, kind },
            preview: { version: 8, moves: APPLIED.lines, kept: [] },
          },
        })
      )
    );

  it("offers the last time the rule was applied, and previews an undo on a deck changed since", async () => {
    lastTime("printingRule");
    answers(PREVIEW, [200, aReview()]);
    const undone = answers(
      REVERT,
      [
        409,
        {
          preview: {
            version: 12,
            moves: [{ name: "Opt", from: 1, to: 1 }],
            kept: [{ name: "Ring", why: "edited" }],
          },
        },
      ],
      [200, { kept: [{ name: "Ring", why: "edited" }] }]
    );
    const dialog = await openDialog();
    expect(
      await screen.findByText(/Your rule was applied to this deck on Dec 27/)
    ).toBeVisible();

    await press("Undo");

    expect(await screen.findByRole("alert")).toHaveTextContent(
      /nothing is undone yet\. 1 card would get its former printing back/
    );
    expect(dialog).toHaveTextContent(
      /you have changed their printing since: Ring\./
    );
    await press("Give the former printings back");
    expect(
      await screen.findByText(/^Undone, except for the cards .*: Ring\.$/)
    ).toBeVisible();
    expect(undone).toEqual([{ expectedVersion: 8 }, { expectedVersion: 12 }]);
    expect(screen.queryByText(/Your rule was applied/)).toBeNull();
  });

  it("says nothing of another kind of change", async () => {
    lastTime("completion");
    answers(PREVIEW, [200, aReview()]);

    await openDialog();
    await box("Opt");

    expect(screen.queryByText(/Your rule was applied/)).toBeNull();
  });

  it.each([
    [404, /This change is no longer on record/, false],
    [401, /Your session has ended, so nothing was undone/, true],
  ])("says why nothing was undone on a %i", async (status, words, canRetry) => {
    lastTime("printingRule");
    answers(PREVIEW, [200, aReview()]);
    answers(REVERT, [status, {}]);
    await openDialog();

    await press("Undo");

    expect(await screen.findByRole("alert")).toHaveTextContent(words);
    expect(screen.queryByRole("button", { name: "Undo" }) !== null).toBe(
      canRetry
    );
  });
});

it("speaks French", async () => {
  answers(PREVIEW, [
    200,
    aReview({ lines: [aLine("Opt", { current: { source: "legacy" } })] }),
  ]);

  const dialog = await openDialog("fr");

  expect(await box("Opt")).toBeChecked();
  expect(dialog).toHaveTextContent(/Raison non enregistrée/);
  expect(dialog).toHaveTextContent(/Prix du deck maintenant10,00\sUSD/);
  expect(screen.getByRole("button", { name: "Changer 1 carte" })).toBeVisible();
});
