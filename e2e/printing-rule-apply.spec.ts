/**
 * A player applies their printing rule to a deck they already have: they see
 * each change first, write the checked ones, and one undo gives the former
 * printings back (I-57 slice 9).
 *
 * An account of this test's own, on the real routes and database. The server
 * asks the Scryfall stand-in, which holds two recorded printings of Grizzly
 * Bears: The Zeta Set (2026, without a price) and Tenth Edition (2007). The deck
 * holds the newer one twice: in the main deck with no reason recorded, and in
 * the sideboard as a printing the player picked.
 *
 * @module e2e/printing-rule-apply
 */
import type { Page } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
  openDeckInListView,
  showPhoneStatistics,
} from "./helpers";
import { newPlayer } from "./new-player";

const CARD = "Grizzly Bears";
const ZETA_SET = "6090e321-94c3-4755-b01e-121ea1828fbd";
const TENTH_EDITION = "409f9b88-f03e-40b6-9883-68c14c37c0de";
const APPLY = "Apply my printing rule";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The printing, the price and the reason of the card the server holds in each zone. */
async function savedPrintings(page: Page, deckId: string) {
  const answer = await getThroughApi(page.request, `/api/decks/${deckId}`);
  const deck: unknown = await answer.json();
  if (!isRecord(deck) || !Array.isArray(deck.cards)) return {};
  return Object.fromEntries(
    deck.cards
      .filter(isRecord)
      .map(({ zone, scryfallId, price, printingSource }) => [
        zone,
        { scryfallId, price, printingSource },
      ])
  );
}

const BEFORE = {
  main: { scryfallId: ZETA_SET, price: null, printingSource: "legacy" },
  sideboard: { scryfallId: ZETA_SET, price: null, printingSource: "explicit" },
};

/** Opens the dialog from the Deck Price panel. */
async function openReview(page: Page) {
  await page.getByRole("button", { name: APPLY }).click();
  return page.getByRole("dialog", { name: APPLY });
}

test("a player applies their printing rule to a deck, and takes it back", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Imani",
    email: `printing-apply-${Date.now()}@test.local`,
    address: "203.0.113.63",
  });
  // Commander would allow one copy of the card in the whole deck.
  const deckId = await createDeckThroughApi(
    page.request,
    "Older printings",
    "modern"
  );
  const bears = {
    scryfallId: ZETA_SET,
    name: CARD,
    manaCost: "{1}{G}",
    cmc: 2,
    typeLine: "Creature — Bear",
    colorIdentity: ["G"],
    category: "creature",
    imageUri: GRIZZLY_BEARS_PRINTINGS_RECORDED[0]?.image_uris?.grid,
  };
  await addCardsThroughApi(page.request, deckId, [
    { ...bears, quantity: 2 },
    { ...bears, zone: "sideboard", printingSource: "explicit" },
  ]);

  await test.step("without a rule, they are led to Settings and save one", async () => {
    await openDeckInListView(page, deckId);
    const dialog = await openReview(page);
    await dialog.getByRole("link", { name: "Choose my printing rule" }).click();
    await page.waitForURL(/\/settings\/printings$/);
    await page.getByRole("radio", { name: "The original" }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Your rule is saved.")).toBeVisible();
  });

  const inMain = { name: `${CARD} ×2` };
  const inSideboard = { name: CARD, exact: true };

  await test.step("they see each change, their own pick unchecked", async () => {
    await openDeckInListView(page, deckId);
    const dialog = await openReview(page);
    const checkbox = dialog.getByRole("checkbox", inMain);
    await expect(checkbox).toBeChecked();
    await expect(checkbox).toHaveAccessibleDescription(
      /The Zeta Set \(SLZ\) no\. 319.*Reason not recorded.*Tenth Edition \(10E\) no\. 268.*USD\s0\.22/
    );
    await expect(dialog.getByRole("checkbox", inSideboard)).not.toBeChecked();
    await expect(dialog.getByText(/USD\s0\.44/)).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("printing-rule-apply-1280.png"),
      animations: "disabled",
    });
  });

  await test.step("only the checked card changes, and Undo gives it back", async () => {
    const dialog = page.getByRole("dialog", { name: APPLY });
    await dialog.getByRole("button", { name: "Change 1 card" }).click();
    await expect(
      dialog.getByText("1 card has its new printing.")
    ).toBeFocused();
    expect(await savedPrintings(page, deckId)).toEqual({
      ...BEFORE,
      main: {
        scryfallId: TENTH_EDITION,
        price: 0.22,
        printingSource: "rule",
      },
    });
    await page.screenshot({
      path: testInfo.outputPath("printing-rule-applied-1280.png"),
      animations: "disabled",
    });

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(page.getByText(/USD\s0\.44/).first()).toBeVisible();
    await page.keyboard.press("Control+z");
    await expect.poll(() => savedPrintings(page, deckId)).toEqual(BEFORE);
  });

  await test.step("on a phone, the whole dialog fits the screen", async () => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload();
    await showPhoneStatistics(page);
    const dialog = await openReview(page);
    await expect(dialog.getByRole("checkbox", inMain)).toBeChecked();
    const button = dialog.getByRole("button", { name: "Change 1 card" });
    await expect(button).toBeInViewport({ ratio: 1 });
    expect(
      await dialog.evaluate((sheet) => sheet.scrollWidth <= sheet.clientWidth)
    ).toBe(true);
    await page.screenshot({
      path: testInfo.outputPath("printing-rule-apply-390.png"),
      animations: "disabled",
    });
  });

  await page.context().close();
});
