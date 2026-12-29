/**
 * The deck's total in dollars and in euros, as Scryfall gives them (I-96 slice 3): read when the
 * player opens it, each amount labelled, a missing one said to be missing, and none converted.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { delay, http, HttpResponse } from "msw";
import { afterEach, describe, expect, it } from "vitest";
import { useDeckStore } from "@/lib/deck/store";
import type { DeckCard } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { setupMsw } from "@/test/msw";
import { noDeckPrintingRule } from "@/test/no-printing-rule";
import { renderWithProviders, type TestLocale } from "@/test/render";
import { DeckPriceDisplay } from "./DeckPriceDisplay";

const COLLECTION = "https://api.scryfall.com/cards/collection";
const COMMANDER = "00000000-0000-4000-8000-0000000000aa";
const RING = "00000000-0000-4000-8000-0000000000bb";
const ASIDE = "00000000-0000-4000-8000-0000000000cc";

const PRINTINGS = [
  aScryfallCard({ id: COMMANDER, prices: { usd: "10.00", eur: "4.00" } }),
  aScryfallCard({ id: RING, prices: { usd: "1.50", eur: null } }),
  aScryfallCard({ id: ASIDE, prices: { usd: "99.00", eur: "99.00" } }),
];

/** The bodies of the lookups sent to Scryfall. */
const asked: unknown[] = [];

const server = setupMsw(
  noDeckPrintingRule,
  http.post(COLLECTION, async ({ request }) => {
    asked.push(await request.json());
    return HttpResponse.json({
      object: "list",
      not_found: [],
      data: PRINTINGS,
    });
  })
);

afterEach(() => {
  asked.length = 0;
  useDeckStore.setState({ decks: {}, activeDeckId: null });
});

function renderDeck(cards: DeckCard[], locale: TestLocale = "en") {
  const commander = aDeckCard({
    id: "commander",
    scryfallId: COMMANDER,
    price: 7,
  });
  const deck = aDeck({ commander, cards });
  useDeckStore.setState({ decks: { [deck.id]: deck }, activeDeckId: deck.id });
  return renderWithProviders(<DeckPriceDisplay />, { locale });
}

const TWO_RINGS = aDeckCard({ id: "ring", scryfallId: RING, quantity: 2 });

const openTotals = (name = "Total in dollars and euros") =>
  userEvent.click(screen.getByRole("button", { name }));

/** What the panel says beside a currency's label. */
async function amountOf(label: string): Promise<HTMLElement> {
  const amount = (await screen.findByText(label)).nextElementSibling;
  if (!(amount instanceof HTMLElement)) throw new Error(`no amount: ${label}`);
  return amount;
}

describe("DeckPriceDisplay: the total in dollars and in euros", () => {
  it("asks Scryfall nothing until the player opens the totals", () => {
    renderDeck([TWO_RINGS]);

    expect(
      screen.getByRole("button", { name: "Total in dollars and euros" })
    ).toHaveAttribute("aria-expanded", "false");
    expect(asked).toEqual([]);
  });

  it("shows Scryfall's dollars and euros for the deck you play, and the copies without euros", async () => {
    renderDeck([
      TWO_RINGS,
      aDeckCard({ id: "aside", scryfallId: ASIDE, zone: "maybeboard" }),
    ]);

    await openTotals();

    expect(await amountOf("In dollars")).toHaveTextContent(/^USD\s13\.00$/);
    expect(await amountOf("In euros")).toHaveTextContent(
      /^EUR\s4\.002 cards with no EUR from Scryfall$/
    );
    expect(
      screen.getByText(/^Scryfall, not a quote\. Read .*2\d{3}/)
    ).toBeInTheDocument();
    expect(asked).toEqual([{ identifiers: [{ id: COMMANDER }, { id: RING }] }]);
  });

  it("says there is no amount, not zero, when Scryfall sent none in a currency", async () => {
    server.use(
      http.post(COLLECTION, () =>
        HttpResponse.json({ object: "list", not_found: [], data: [] })
      )
    );
    renderDeck([]);

    await openTotals();

    expect(await amountOf("In dollars")).toHaveTextContent(
      /^No USD from Scryfall$/
    );
    expect(await amountOf("In euros")).toHaveTextContent(
      /^No EUR from Scryfall$/
    );
  });

  it("leaves out of the lookup an id that names no printing, so the others are still read", async () => {
    renderDeck([aDeckCard({ id: "stub", scryfallId: "stub" })]);

    await openTotals();

    expect(await amountOf("In euros")).toHaveTextContent(
      /1 card with no EUR from Scryfall/
    );
    expect(asked).toEqual([{ identifiers: [{ id: COMMANDER }] }]);
  });

  it("says it is reading, then that Scryfall did not answer, and reads again on demand", async () => {
    server.use(
      http.post(
        COLLECTION,
        async () => {
          await delay(50);
          return new HttpResponse(null, { status: 400 });
        },
        { once: true }
      )
    );
    renderDeck([]);

    await openTotals();
    expect(
      await screen.findByText("Reading the prices from Scryfall…")
    ).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Scryfall did not answer. The deck is unchanged."
    );
    expect(screen.queryByText(/USD\s0/)).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await amountOf("In euros")).toHaveTextContent(/^EUR\s4\.00$/);
  });

  it("speaks French on a French page", async () => {
    renderDeck([TWO_RINGS], "fr");

    await openTotals("Total en dollars et en euros");

    expect(await amountOf("En dollars")).toHaveTextContent(/^13,00\sUSD$/);
    expect(await amountOf("En euros")).toHaveTextContent(
      /^4,00\sEUR2 cartes sans prix en EUR chez Scryfall$/
    );
  });
});
