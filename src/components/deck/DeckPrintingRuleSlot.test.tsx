/**
 * A deck's own printing rule, as the player meets it in the Deck Price panel (I-57 slice 10,
 * requirements 5.1 and 5.3): which rule the deck follows, the choice between theirs and one for this
 * deck only, and what a save says.
 *
 * Sociable: the panel, the dialog, the settings form, the clients and the deck store are the real
 * ones. MSW stands in for the deck's route, which its own test pins.
 */
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { GUEST_DECK_ID } from "@/lib/deck/guest-deck";
import { useDeckStore } from "@/lib/deck/store";
import { printingsByRule } from "@/lib/printing/ask-printing-rule";
import type { DeckPrintingRules } from "@/lib/printing/deck-printing-rule";
import {
  preferenceOf,
  type PrintingPreferenceFields,
} from "@/lib/printing/printing-preference";
import { DEFAULT_PRINTING_RULE } from "@/lib/printing/printing-rule";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { setupMsw } from "@/test/msw";
import { NO_DECK_RULE, NO_RULE } from "@/test/no-printing-rule";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckPriceDisplay } from "./DeckPriceDisplay";

const ROUTE = "*/api/decks/:id/printing-rule";
const NEWEST = preferenceOf(DEFAULT_PRINTING_RULE);
const CHEAPEST: PrintingPreferenceFields = { ...NEWEST, order: "cheapest" };
const TITLE = "This deck’s printing rule";

let held: DeckPrintingRules;
let writes: unknown[];
const server = setupMsw(
  http.get(ROUTE, () => HttpResponse.json(held)),
  http.put(ROUTE, async ({ request, params }) => {
    const body = await request.json();
    writes.push(["PUT", params.id, body]);
    return new HttpResponse(null, { status: 204 });
  }),
  http.delete(ROUTE, ({ params }) => {
    writes.push(["DELETE", params.id]);
    return new HttpResponse(null, { status: 204 });
  })
);

/** Opens a deck that holds a card: the panel is only there for one. */
function openDeck(id: string) {
  useDeckStore.setState({
    decks: { [id]: aDeck({ id, cards: [aDeckCard({ price: 0.5 })] }) },
    activeDeckId: id,
  });
}

// The dialog's own chunk, compiled here at its first import, outlasts the wait of one query.
beforeAll(() => import("./DeckPrintingRuleDialog"));

beforeEach(() => {
  held = NO_DECK_RULE;
  writes = [];
  openDeck("deck-1");
});

const user = userEvent.setup();
const show = (locale: TestLocale = "en") =>
  renderWithProviders(<DeckPriceDisplay />, { locale });

/** Opens the dialog and waits for its form. */
async function openForm() {
  show();
  await user.click(screen.getByRole("button", { name: TITLE }));
  const dialog = await screen.findByRole("dialog", { name: TITLE });
  await within(dialog).findByRole("group", {
    name: "Which rule does this deck follow?",
  });
  return within(dialog);
}
const own = { name: "A rule for this deck only" };
const mine = { name: "My rule in Settings" };

describe("the line of the panel", () => {
  it.each<[TestLocale, DeckPrintingRules, string]>([
    ["en", NO_DECK_RULE, "None"],
    ["en", { deck: null, account: NEWEST }, "My rule in Settings"],
    ["en", { deck: CHEAPEST, account: NEWEST }, "This deck’s own"],
    ["en", { deck: CHEAPEST, account: null }, "This deck’s own"],
    ["fr", { deck: CHEAPEST, account: NEWEST }, "Propre à ce deck"],
    ["fr", { deck: null, account: NEWEST }, "Celle des paramètres"],
  ])(
    "says whose rule the deck follows (%s, %j)",
    async (locale, rules, says) => {
      held = rules;
      show(locale);
      expect(await screen.findByText(says)).toBeVisible();
    }
  );

  it("stands in place while the answer is on its way", async () => {
    server.use(
      http.get(ROUTE, async () => {
        await delay(30);
        return HttpResponse.json(held);
      })
    );
    show();
    expect(screen.getByText("Loading…")).toBeVisible();
    expect(screen.getByRole("button", { name: TITLE })).toBeEnabled();
    expect(await screen.findByText("None")).toBeVisible();
  });

  it.each([
    ["a refusal", () => new HttpResponse(null, { status: 500 })],
    ["an answer that is no record", () => HttpResponse.json(null)],
    ["half an answer", () => HttpResponse.json({ account: null })],
    ["the other half", () => HttpResponse.json({ deck: null })],
    [
      "a rule without an order",
      () => HttpResponse.json({ deck: {}, account: null }),
    ],
  ])("claims no rule after %s", async (_what, answer) => {
    server.use(http.get(ROUTE, answer));
    show();
    expect(await screen.findByText("Not read")).toBeVisible();
  });

  it("is not there for a guest, whom the server knows no rule of", () => {
    openDeck(GUEST_DECK_ID);
    show();
    expect(
      screen.queryByRole("button", { name: TITLE })
    ).not.toBeInTheDocument();
  });
});

describe("the dialog", () => {
  it("says the player's rule in words, leads to it, and starts the deck's from it", async () => {
    held = { deck: null, account: CHEAPEST };
    const dialog = await openForm();

    expect(dialog.getByRole("radio", mine)).toBeChecked();
    expect(dialog.getByRole("radio", mine)).toHaveAccessibleDescription(
      /^Cheapest printing/
    );
    expect(
      dialog.getByRole("link", { name: "Change my rule in Settings" })
    ).toHaveAttribute("href", expect.stringContaining("/settings/printings"));
    expect(
      dialog.queryByRole("radio", { name: "The original" })
    ).not.toBeInTheDocument();

    await user.click(dialog.getByRole("radio", own));
    expect(dialog.getByRole("radio", { name: /cheapest/i })).toBeChecked();
  });

  it("gives the deck a rule of its own, and says that its cards have not changed", async () => {
    const dialog = await openForm();
    expect(dialog.getByRole("radio", mine)).toHaveAccessibleDescription(
      /You have not saved one/
    );

    await user.click(dialog.getByRole("radio", own));
    await user.click(dialog.getByRole("radio", { name: "The original" }));
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(
      await dialog.findByText(
        /^Saved\. This deck follows its own rule.*not changed/
      )
    ).toBeVisible();
    expect(writes).toEqual([["PUT", "deck-1", { ...NEWEST, order: "oldest" }]]);

    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(screen.getByText("This deck’s own")).toBeVisible();
    expect(screen.getByRole("button", { name: TITLE })).toHaveFocus();
  });

  it("gives the deck back to the player's rule", async () => {
    held = { deck: CHEAPEST, account: NEWEST };
    const dialog = await openForm();
    expect(dialog.getByRole("radio", own)).toBeChecked();

    await user.click(dialog.getByRole("radio", mine));
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(
      await dialog.findByText(/^Saved\. This deck has no rule of its own/)
    ).toBeVisible();
    expect(writes).toEqual([["DELETE", "deck-1"]]);
  });

  it("makes the next card added ask again, where the deck followed no rule before", async () => {
    let asked = 0;
    server.use(
      http.post("/api/printings/resolve", () => {
        asked += 1;
        return HttpResponse.json(NO_RULE);
      })
    );
    await printingsByRule("deck-1", ["Opt"]);
    await printingsByRule("deck-1", ["Opt"]);
    const before = asked;

    const dialog = await openForm();
    await user.click(dialog.getByRole("radio", own));
    await user.click(dialog.getByRole("button", { name: "Save" }));
    await dialog.findByText(/^Saved/);
    await printingsByRule("deck-1", ["Opt"]);

    expect(asked).toBe(before + 1);
  });

  it.each([
    [500, /was not saved\. Try again/],
    [404, /was not saved\. Try again/],
    [401, /no longer signed in/],
  ])(
    "keeps the choice and says so when the save answers %i",
    async (status, says) => {
      server.use(http.put(ROUTE, () => new HttpResponse(null, { status })));
      const dialog = await openForm();
      await user.click(dialog.getByRole("radio", own));
      await user.click(dialog.getByRole("button", { name: "Save" }));

      expect(await dialog.findByRole("alert")).toHaveTextContent(says);
      expect(dialog.getByRole("radio", own)).toBeChecked();
    }
  );

  it("says that nothing was saved when the network fails", async () => {
    server.use(http.put(ROUTE, () => HttpResponse.error()));
    const dialog = await openForm();
    await user.click(dialog.getByRole("radio", own));
    await user.click(dialog.getByRole("button", { name: "Save" }));

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      /was not saved\. Try again/
    );
    expect(dialog.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("offers to read the rule again after a failure", async () => {
    server.use(http.get(ROUTE, () => new HttpResponse(null, { status: 500 })));
    show();
    await user.click(screen.getByRole("button", { name: TITLE }));
    const dialog = await screen.findByRole("dialog", { name: TITLE });
    await within(dialog).findByRole("alert");

    server.resetHandlers();
    await user.click(within(dialog).getByRole("button", { name: "Try again" }));

    expect(await within(dialog).findByRole("radio", mine)).toBeChecked();
  });
});
