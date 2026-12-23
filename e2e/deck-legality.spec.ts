/**
 * The server's legality verdict in the builder (I-42 slice 2, requirements 2.2 and 2.3): a deck
 * opens with its illegal cards named, a saved change is judged again, and a check that did not run
 * says so.
 *
 * The verdict comes from the app's own route, which reads the cards from the Scryfall stand-in.
 * Two rows make a deck illegal there: Treasure, a token Scryfall marks `not_legal`, and a printing
 * the stand-in does not know, which no one can vouch for.
 *
 * @module e2e/deck-legality
 */
import type { Locator, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  deckCardRow,
  openDeckInListView,
  type DeckCardSeed,
  type DeckSeed,
} from "./helpers";

/** Ids of recorded printings (`src/lib/scryfall/fixtures`), all but the last. */
const TALRAND: DeckCardSeed = {
  scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
  colorIdentity: ["U"],
  category: "commander",
  isCommander: true,
};
const SOL_RING: DeckCardSeed = {
  scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f",
  name: "Sol Ring",
  typeLine: "Artifact",
  category: "ramp",
};
const TREASURE: DeckCardSeed = {
  scryfallId: "3dfaedeb-f8ec-4f0e-b243-c850770a86f2",
  name: "Treasure",
  typeLine: "Token Artifact — Treasure",
};
const UNKNOWN_PRINTING: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-000000004202",
  name: "Unknown Printing",
  typeLine: "Artifact",
};

const ILLEGAL_DECK: DeckSeed = {
  name: "Legality Verdict",
  cards: [TALRAND, SOL_RING, TREASURE, UNKNOWN_PRINTING],
};
const LEGAL_DECK: DeckSeed = {
  name: "Legal Deck",
  cards: [TALRAND, SOL_RING],
};

const legalityPanel = (page: Page): Locator =>
  page.getByRole("region", { name: "Card legality" });

test.describe("Deck legality in the builder", () => {
  test("names each illegal card with its verdict and source, and judges the deck again once a card is removed", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(ILLEGAL_DECK);
    await openDeckInListView(page, deckId);
    const panel = legalityPanel(page);

    await panel
      .getByRole("button", {
        name: "1 card is not legal in Commander, 1 card could not be checked",
      })
      .click();
    await expect(panel.getByRole("listitem")).toHaveText([
      /Treasure.*Not legal in Commander/,
      /Unknown Printing.*Not checked: Scryfall has no data for this printing/,
    ]);
    await expect(
      panel.getByText(/^Scryfall's Commander list, card data of /)
    ).toBeVisible();

    await deckCardRow(page, "Treasure").click();

    await expect(
      panel.getByRole("button", { name: "1 card could not be checked" })
    ).toBeVisible();
    await expect(panel.getByText("Treasure")).toHaveCount(0);
  });

  test("says every card is legal, and fits a 360 px phone", async ({
    page,
    seededDeck,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    const deckId = await seededDeck.create(LEGAL_DECK);
    await openDeckInListView(page, deckId);

    await expect(
      legalityPanel(page).getByText("Every card is legal in Commander.")
    ).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth)
    ).toBeLessThanOrEqual(360);
  });

  test("says the check did not run when the request fails, and runs it again on demand", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(LEGAL_DECK);
    const legalityRoute = `**/api/decks/${deckId}/legality`;
    await page.route(legalityRoute, (route) =>
      route.fulfill({ status: 502, json: { error: "unavailable" } })
    );
    await openDeckInListView(page, deckId);
    const panel = legalityPanel(page);

    await expect(panel.getByRole("alert")).toHaveText(
      "The legality check did not run. This deck may hold cards that are not legal in Commander."
    );
    await expect(panel.getByText(/Every card is legal/)).toHaveCount(0);

    await page.unroute(legalityRoute);
    await panel.getByRole("button", { name: "Check again" }).click();

    await expect(
      panel.getByText("Every card is legal in Commander.")
    ).toBeVisible();
  });

  for (const width of [360, 1280]) {
    test(`leaves the deck where it is when the verdict replaces the check, at ${width} px`, async ({
      page,
      seededDeck,
    }) => {
      await page.setViewportSize({ width, height: 780 });
      const deckId = await seededDeck.create(ILLEGAL_DECK);
      let letThrough = (): void => undefined;
      const held = new Promise<void>((resolve) => {
        letThrough = resolve;
      });
      await page.route(`**/api/decks/${deckId}/legality`, async (route) => {
        await held;
        await route.continue();
      });
      await openDeckInListView(page, deckId);
      const panel = legalityPanel(page);
      await expect(panel.getByText("Checking card legality…")).toBeVisible();
      const mainTab = page.getByRole("button", { name: /^Main \(/ });
      const before = await mainTab.boundingBox();
      expect(before).not.toBeNull();

      letThrough();
      await expect(
        panel.getByRole("button", { name: /not legal in Commander/ })
      ).toBeVisible();

      expect(await mainTab.boundingBox()).toEqual(before);
    });
  }
});
