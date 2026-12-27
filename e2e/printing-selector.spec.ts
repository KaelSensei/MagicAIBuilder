/**
 * The printing selector says each printing's number and price, and marks the one the player's rule
 * picks; the player still chooses another by hand. Without a saved rule nothing is marked (I-57
 * slice 12, D-46). A printing the player pins there goes to their other decks, without a rule, until
 * they remove the pin in the settings (slice 11).
 *
 * Each test has an account of its own, on the real routes and database. The Scryfall stand-in holds two
 * recorded printings of Grizzly Bears: The Zeta Set (2026), without a price, and Tenth Edition
 * (2007), which the rule "The original" picks.
 *
 * @module e2e/printing-selector
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
  openDeckInListView,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const CARD = "Grizzly Bears";
const ZETA_SET = "6090e321-94c3-4755-b01e-121ea1828fbd";
const TENTH_EDITION = "409f9b88-f03e-40b6-9883-68c14c37c0de";
const BEARS = {
  scryfallId: TENTH_EDITION,
  name: CARD,
  manaCost: "{1}{G}",
  cmc: 2,
  typeLine: "Creature — Bear",
  colorIdentity: ["G"],
  category: "creature",
  quantity: 1,
};
const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;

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

/** Opens the row's selector, and waits for the server's word on the rule. */
async function openSelector(page: Page): Promise<Locator> {
  const ruleAnswered = page.waitForResponse("**/api/printings/resolve");
  await page
    .getByRole("button", { name: `Change the printing of ${CARD}` })
    .click();
  expect((await ruleAnswered).ok()).toBe(true);
  const dialog = page.getByRole("dialog", { name: CARD });
  await expect(dialog.getByText("2 printings available")).toBeVisible();
  return dialog;
}

/** Pictures of the open dialog, settled, on a computer and on a phone. */
async function capture(
  page: Page,
  testInfo: TestInfo,
  dialog: Locator,
  name: string
): Promise<void> {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await expect(dialog).toBeInViewport();
    await expect(dialog).toHaveCSS("opacity", "1");
    if (size === PHONE) await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${size.width}.png`),
      animations: "disabled",
    });
  }
}

test("the printing selector shows number and price, and marks the pick of a saved rule only", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Selma",
    email: `printing-selector-${Date.now()}@test.local`,
    address: "203.0.113.76",
  });
  // The list of printings is the browser's own request.
  await forwardScryfallToStandIn(page.context());
  const deckId = await createDeckThroughApi(page.request, "Printing selector");
  await addCardsThroughApi(page.request, deckId, [BEARS]);
  const zetaSet = `${CARD} — The Zeta Set, no. 319`;
  const tenthEdition = `${CARD} — Tenth Edition, no. 268`;

  await test.step("without a rule: numbers and prices, no mark", async () => {
    await openDeckInListView(page, deckId);
    const dialog = await openSelector(page);

    await expect(
      dialog.getByRole("button", { name: zetaSet })
    ).toHaveAccessibleDescription("No known price");
    await expect(
      dialog.getByRole("button", { name: tenthEdition })
    ).toHaveAccessibleDescription(/^USD\s0\.22$/);
    await expect(dialog.getByText("SLZ no. 319")).toBeVisible();
    await expect(dialog.getByText("Your rule’s pick")).toHaveCount(0);
    await expect(dialog.getByRole("status")).toBeEmpty();
    await capture(page, testInfo, dialog, "printing-selector-no-rule");
  });

  await test.step("they save the original printing as their rule", async () => {
    await page.goto("/settings/printings");
    await page.getByRole("radio", { name: "The original" }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Your rule is saved.")).toBeVisible();
  });

  await test.step("the rule's pick is marked, and reached from its sentence", async () => {
    await openDeckInListView(page, deckId);
    const dialog = await openSelector(page);
    const picked = dialog.getByRole("button", { name: tenthEdition });

    await expect(dialog.getByRole("status")).toHaveText(
      "Your printing rule picks Tenth Edition, no. 268."
    );
    await expect(dialog.getByText("Your rule’s pick")).toHaveCount(1);
    await expect(picked).toHaveAccessibleDescription(
      /^Your rule’s pick USD\s0\.22$/
    );
    await dialog.getByRole("button", { name: "Show it" }).click();
    await expect(picked).toBeFocused();
    await capture(page, testInfo, dialog, "printing-selector-rule");
  });

  await test.step("another printing chosen by hand stays the player's choice", async () => {
    const dialog = page.getByRole("dialog", { name: CARD });
    await dialog.getByRole("button", { name: zetaSet }).click();
    await expect(dialog).toHaveCount(0);
    await expect
      .poll(() => savedPrintings(page, deckId))
      .toEqual([{ scryfallId: ZETA_SET, printingSource: "explicit" }]);
  });

  await page.context().close();
});

/** Adds the open deck's card to another deck of the player, from its row. */
async function addToOtherDeck(page: Page, deckName: string): Promise<void> {
  await page
    .getByRole("button", { name: `More actions for ${CARD}`, exact: true })
    .click();
  await page.getByRole("menuitem", { name: "Add to another deck…" }).click();
  const picker = page.getByRole("dialog", {
    name: `Add ${CARD} to another deck`,
  });
  await picker.getByRole("button", { name: deckName }).click();
  await expect(picker).toHaveCount(0);
}

test("a pinned printing goes to the player's other decks, without a rule, until the pin is removed", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Pina",
    email: `printing-pin-${Date.now()}@test.local`,
    address: "203.0.113.77",
  });
  await forwardScryfallToStandIn(page.context());
  const deckId = await createDeckThroughApi(page.request, "Pins at home");
  const pinnedDeck = await createDeckThroughApi(page.request, "Deck with pin");
  const laterDeck = await createDeckThroughApi(page.request, "Deck after pin");
  await addCardsThroughApi(page.request, deckId, [BEARS]);

  await test.step("they pin The Zeta Set: it is marked, and the row keeps its printing", async () => {
    await openDeckInListView(page, deckId);
    const dialog = await openSelector(page);
    await dialog
      .getByRole("button", { name: "Pin The Zeta Set, no. 319", exact: true })
      .click();

    await expect(dialog.getByRole("status")).toHaveText(
      "You pinned The Zeta Set, no. 319: you get it each time you add this card to a deck."
    );
    await expect(dialog.getByText("Pinned", { exact: true })).toHaveCount(1);
    await capture(page, testInfo, dialog, "printing-selector-pinned");
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    expect(await savedPrintings(page, deckId)).toMatchObject([
      { scryfallId: TENTH_EDITION },
    ]);
  });

  await test.step("the card added to another deck is the pinned printing", async () => {
    await addToOtherDeck(page, "Deck with pin");
    await expect
      .poll(() => savedPrintings(page, pinnedDeck))
      .toEqual([{ scryfallId: ZETA_SET, printingSource: "pin" }]);
  });

  await test.step("they remove the pin in the settings", async () => {
    await page.goto("/settings/printings");
    const pins = page.getByRole("region", { name: "My pinned printings" });
    const pin = pins.getByRole("listitem").filter({ hasText: CARD });
    await expect(pin).toContainText("The Zeta Set (SLZ) no. 319");
    for (const size of [PHONE, DESKTOP]) {
      await page.setViewportSize(size);
      await pins.scrollIntoViewIfNeeded();
      if (size === PHONE) await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`printing-pins-${size.width}.png`),
        animations: "disabled",
        fullPage: true,
      });
    }

    await pins.getByRole("button", { name: `Unpin ${CARD}` }).click();
    await expect(pins.getByRole("status")).toContainText("no longer pinned");
    await expect(pin).toHaveCount(0);
  });

  await test.step("the next deck gets the usual printing, and the last one keeps the pinned", async () => {
    await openDeckInListView(page, deckId);
    await addToOtherDeck(page, "Deck after pin");
    await expect
      .poll(() => savedPrintings(page, laterDeck))
      .toMatchObject([{ scryfallId: TENTH_EDITION }]);
    expect(await savedPrintings(page, pinnedDeck)).toEqual([
      { scryfallId: ZETA_SET, printingSource: "pin" },
    ]);
  });

  await page.context().close();
});
