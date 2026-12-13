/**
 * I-06, AC-06-05 and AC-06-111: the acquisition plan's subtotal never shows a
 * zero in place of an unknown price.
 *
 * Scryfall has no US dollar price for some printings. When no missing copy had
 * one, the plan read "Known-price subtotal: USD 0.00", as if the cards were free.
 *
 * Sociable at the HTTP boundary: the real panel, totals and catalogs. MSW
 * serves `GET /api/collection/acquisition-plan`; a request no handler serves
 * fails the test.
 */
import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { renderWithIntl } from "@/test/render-with-intl";
import { AcquisitionPlanPanel } from "./AcquisitionPlanPanel";

/** A missing printing, reduced to what sets the plan's subtotal. */
interface MissingPrinting {
  readonly name: string;
  /** Copies to buy now. */
  readonly copies: number;
  /** Copies the deck chose to buy later; none when absent. */
  readonly deferredCopies?: number;
  /** Per copy, in US dollars; `null` when Scryfall has no price. */
  readonly price: number | null;
}

const TWO_UNPRICED_ISLANDS: MissingPrinting = {
  name: "Island",
  copies: 2,
  price: null,
};
const ONE_UNPRICED_FOREST: MissingPrinting = {
  name: "Forest",
  copies: 1,
  price: null,
};
const TWO_SOL_RINGS: MissingPrinting = {
  name: "Sol Ring",
  copies: 2,
  price: 2.5,
};
const A_DEFERRED_MANA_VAULT: MissingPrinting = {
  name: "Mana Vault",
  copies: 0,
  deferredCopies: 1,
  price: 40,
};

const server = setupMsw();

/** Makes the server answer that one deck misses these printings. */
function theDeckMisses(...printings: readonly MissingPrinting[]): void {
  const deck = { id: "deck-1", name: "Artifacts" };
  server.use(
    http.get("/api/collection/acquisition-plan", () =>
      HttpResponse.json({
        deckCount: 1,
        decks: [deck],
        items: printings.map(({ name, copies, deferredCopies = 0, price }) => ({
          scryfallId: `printing-${name}`,
          name,
          requiredQuantity: copies + deferredCopies,
          ownedQuantity: 0,
          acquireQuantity: copies,
          deferredQuantity: deferredCopies,
          price,
          decks: [{ ...deck, quantity: copies + deferredCopies }],
          deferred:
            deferredCopies === 0
              ? []
              : [{ ...deck, mode: "buy_later", quantity: deferredCopies }],
        })),
      })
    )
  );
}

/** The words that find the plan in each language tested. */
const PLAN_WORDS = {
  en: { title: "Acquisition plan", subtotal: /Known-price subtotal/ },
  fr: { title: "Plan d’acquisition", subtotal: /Sous-total des prix connus/ },
} as const;

/** Opens the plan and reads its summary line, with plain spaces for `Intl`'s no-break ones. */
async function planSummary(
  locale: keyof typeof PLAN_WORDS = "en"
): Promise<string> {
  const words = PLAN_WORDS[locale];
  renderWithIntl(<AcquisitionPlanPanel />, { locale });
  await userEvent.click(screen.getByRole("button", { name: words.title }));
  const summary = await screen.findByText(words.subtotal);
  return (summary.textContent ?? "").replaceAll(/\s/g, " ");
}

describe("the acquisition plan's subtotal, when a price is unknown", () => {
  it("shows a dash, never USD 0.00, when no missing copy has a price", async () => {
    theDeckMisses(TWO_UNPRICED_ISLANDS, ONE_UNPRICED_FOREST);

    expect(await planSummary()).toBe(
      "3 to acquire across 1 decks · Known-price subtotal: —"
    );
    expect(
      screen.getByText("Price unavailable for 3 copies")
    ).toBeInTheDocument();
  });

  it("totals the known prices and says how many copies have none, when only some do", async () => {
    theDeckMisses(TWO_SOL_RINGS, ONE_UNPRICED_FOREST);

    expect(await planSummary()).toBe(
      "3 to acquire across 1 decks · Known-price subtotal: USD 5.00"
    );
    // Once under the summary, once on the Forest's own line.
    expect(screen.getAllByText("Price unavailable for 1 copy")).toHaveLength(2);
  });

  it("shows a dash when the only known price is a deferred copy's, which the subtotal leaves out", async () => {
    theDeckMisses(TWO_UNPRICED_ISLANDS, A_DEFERRED_MANA_VAULT);

    expect(await planSummary()).toBe(
      "2 to acquire across 1 decks · Known-price subtotal: —"
    );
  });

  it("says it in the player's language, for a single copy too", async () => {
    theDeckMisses(ONE_UNPRICED_FOREST);

    expect(await planSummary("fr")).toBe(
      "1 à acquérir pour 1 decks · Sous-total des prix connus : —"
    );
    expect(
      screen.getByText("Prix indisponible pour 1 exemplaire")
    ).toBeInTheDocument();
  });
});
