/**
 * A player saves "the original" as their printing rule, adds a card by its name
 * and gets its oldest printing; one undo takes the card back. The same card in a
 * pasted list gets it too, and the import says why (I-57 slice 5). A list that names another
 * printing keeps it, unless they ask the import to use their rule for every card (slice 6).
 *
 * An account of this test's own. The card search is answered here with the
 * recorded newest printing of Grizzly Bears. The rule goes through the real
 * routes and database, and the server asks the Scryfall stand-in, which holds
 * two recorded printings: The Zeta Set (2026) and Tenth Edition (2007).
 *
 * @module e2e/printing-rule-add
 */
import type { Page } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
import { expect, test } from "./fixtures";
import {
  createDeckThroughApi,
  deckCardRow,
  getThroughApi,
  openDeckInListView,
} from "./helpers";
import { newPlayer } from "./new-player";

const CARD = "Grizzly Bears";
const TENTH_EDITION = "409f9b88-f03e-40b6-9883-68c14c37c0de";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The printing and the reason of each card the server holds. */
async function savedPrintings(page: Page, deckId: string) {
  const answer = await getThroughApi(page.request, `/api/decks/${deckId}`);
  const deck: unknown = await answer.json();
  if (!isRecord(deck) || !Array.isArray(deck.cards)) return [];
  return deck.cards
    .filter(isRecord)
    .map(({ scryfallId, printingSource }) => ({ scryfallId, printingSource }));
}

test("a card added by its name takes the printing of the player's rule", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Nadia",
    email: `printing-rule-${Date.now()}@test.local`,
    address: "203.0.113.58",
  });
  const newest = GRIZZLY_BEARS_PRINTINGS_RECORDED.slice(0, 1);
  await page.route("**/api/cache/search**", (route) =>
    route.fulfill({
      json: {
        hit: true,
        data: {
          object: "list",
          total_cards: 1,
          has_more: false,
          data: newest,
        },
      },
    })
  );

  await test.step("they save the original printing as their rule", async () => {
    await page.goto("/settings/printings");
    await page.getByRole("radio", { name: "The original" }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Your rule is saved.")).toBeVisible();
  });

  const deckId = await createDeckThroughApi(page.request, "Printing rule");
  await openDeckInListView(page, deckId);

  await test.step("quick add shows the card at once, then its oldest printing", async () => {
    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Quick add" });
    await palette.getByRole("combobox", { name: "Quick add" }).fill(CARD);
    await expect(palette.getByRole("option", { selected: true })).toContainText(
      CARD
    );
    await page.keyboard.press("Enter");
    await expect(palette.getByRole("status")).toHaveText(
      `Added ${CARD} to Main.`
    );
    await page.keyboard.press("Escape");
    await expect(deckCardRow(page, CARD)).toBeVisible();

    await expect
      .poll(() => savedPrintings(page, deckId))
      .toEqual([{ scryfallId: TENTH_EDITION, printingSource: "rule" }]);
    // The Tenth Edition's price; the printing the search found has none.
    await expect(page.getByText(/USD\s0\.22/).first()).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("printing-rule-add.png"),
      animations: "disabled",
    });
  });

  await test.step("one undo takes the whole add back", async () => {
    await page.keyboard.press("Control+z");
    await expect(deckCardRow(page, CARD)).toHaveCount(0);
    await expect.poll(() => savedPrintings(page, deckId)).toEqual([]);
  });

  await test.step("a pasted list follows the rule, and its result says so", async () => {
    await page.route("https://api.scryfall.com/cards/collection", (route) =>
      route.fulfill({
        json: { object: "list", not_found: [], data: newest },
      })
    );
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Import" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Import Decklist" });
    await dialog.getByRole("textbox").fill(`1 ${CARD}`);
    await dialog.getByRole("button", { name: "Preview decklist" }).click();
    await dialog.getByRole("button", { name: "Import this preview" }).click();

    await expect(
      dialog.getByText("1 card: chosen by your printing rule.")
    ).toBeVisible();
    await expect
      .poll(() => savedPrintings(page, deckId))
      .toEqual([{ scryfallId: TENTH_EDITION, printingSource: "rule" }]);
    for (const [width, height] of [
      [1280, 800],
      [390, 844],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expect(dialog).toBeInViewport();
      await page.screenshot({
        path: testInfo.outputPath(`printing-rule-import-${width}.png`),
        animations: "disabled",
      });
    }
  });

  await test.step("a list that names a printing takes the rule's when they ask for it", async () => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const namedDeckId = await createDeckThroughApi(page.request, "Named list");
    await openDeckInListView(page, namedDeckId);
    await page
      .getByRole("banner")
      .getByRole("button", { name: "Import" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Import Decklist" });
    await dialog.getByRole("textbox").fill(`1 ${CARD} (SLZ) 319`);
    await dialog.getByRole("button", { name: "Preview decklist" }).click();
    const option = dialog.getByRole("checkbox", {
      name: "Use my printing rule for every card",
    });
    await expect(option).not.toBeChecked();
    await option.check();
    for (const [width, height] of [
      [390, 844],
      [1280, 800],
    ] as const) {
      await page.setViewportSize({ width, height });
      await option.scrollIntoViewIfNeeded();
      await expect(option).toBeInViewport();
      await page.screenshot({
        path: testInfo.outputPath(`printing-rule-for-all-${width}.png`),
        animations: "disabled",
      });
    }
    await dialog.getByRole("button", { name: "Import this preview" }).click();

    await expect(
      dialog.getByText("1 card: chosen by your printing rule.")
    ).toBeVisible();
    await expect
      .poll(() => savedPrintings(page, namedDeckId))
      .toEqual([{ scryfallId: TENTH_EDITION, printingSource: "rule" }]);
  });

  await page.context().close();
});
