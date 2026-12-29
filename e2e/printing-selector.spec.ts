/**
 * The printing selector says each printing's number and price, and marks the one the player's rule
 * picks; the player still chooses another by hand. Without a saved rule nothing is marked (I-57
 * slice 12, D-46). A printing the player pins there goes to their other decks, without a rule, until
 * they remove the pin in the settings (slice 11). A deck with a printing rule of its own follows that
 * one, while their other decks follow theirs (slice 10).
 *
 * Each test has an account of its own, on the real routes and database. The Scryfall stand-in holds two
 * recorded printings of Grizzly Bears: The Zeta Set (2026), without a price, and Tenth Edition
 * (2007), which the rule "The original" picks.
 *
 * @module e2e/printing-selector
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  deckCardRow,
  getThroughApi,
  openDeckInListView,
  showPhoneStatistics,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const CARD = "Grizzly Bears";
const ZETA_SET = "6090e321-94c3-4755-b01e-121ea1828fbd";
const TENTH_EDITION = "409f9b88-f03e-40b6-9883-68c14c37c0de";
/** A card of no interest here, which Scryfall is not asked about. */
const OTHER_CARD = "00000000-0000-4000-8000-000000000640";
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

/** Adds the card by its name with quick add, from the open deck. */
async function quickAdd(page: Page): Promise<void> {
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
  await expect(palette).toHaveCount(0);
  await expect(deckCardRow(page, CARD)).toBeVisible();
}

test("a deck follows a printing rule of its own, and the player's other decks follow theirs", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Odile",
    email: `printing-deck-rule-${Date.now()}@test.local`,
    address: "203.0.113.78",
  });
  await forwardScryfallToStandIn(page.context());
  await page.route("**/api/cache/search**", (route) =>
    route.fulfill({
      json: {
        hit: true,
        data: {
          object: "list",
          total_cards: 1,
          has_more: false,
          data: GRIZZLY_BEARS_PRINTINGS_RECORDED.slice(0, 1),
        },
      },
    })
  );
  const showcase = await createDeckThroughApi(page.request, "Showcase");
  const everyday = await createDeckThroughApi(page.request, "Everyday");
  // The Deck Price panel is there once the deck holds a card.
  await addCardsThroughApi(page.request, showcase, [
    {
      ...BEARS,
      name: "Runeclaw Bear",
      scryfallId: OTHER_CARD,
    },
  ]);
  const title = "This deck’s printing rule";
  const picture = (width: number) => ({
    path: testInfo.outputPath(`deck-printing-rule-${width}.png`),
    animations: "disabled" as const,
  });

  await test.step("they save the original printing as the rule of all their decks", async () => {
    await page.goto("/settings/printings");
    await page.getByRole("radio", { name: "The original" }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Your rule is saved.")).toBeVisible();
  });

  await test.step("they give one deck the newest printing, and its card does not change", async () => {
    await page.setViewportSize(DESKTOP);
    await openDeckInListView(page, showcase);
    await expect(
      page.getByText("My rule in Settings", { exact: true })
    ).toBeVisible();
    await page.getByRole("button", { name: title }).click();
    const dialog = page.getByRole("dialog", { name: title });
    await dialog
      .getByRole("radio", { name: "A rule for this deck only" })
      .check();
    await dialog.getByRole("radio", { name: "The newest" }).check();
    await expect(dialog).toHaveCSS("opacity", "1");
    await page.screenshot(picture(1280));
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(
      dialog.getByText(/^Saved\. This deck follows its own rule/)
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(
      page.getByText("This deck’s own", { exact: true })
    ).toBeVisible();
    expect(await savedPrintings(page, showcase)).toMatchObject([
      { scryfallId: OTHER_CARD },
    ]);
  });

  await test.step("the card added there is the newest printing", async () => {
    await quickAdd(page);
    await expect
      .poll(() => savedPrintings(page, showcase))
      .toContainEqual({ scryfallId: ZETA_SET, printingSource: "rule" });
  });

  await test.step("the same card added to another deck is the original", async () => {
    await addToOtherDeck(page, "Everyday");
    await expect
      .poll(() => savedPrintings(page, everyday))
      .toEqual([{ scryfallId: TENTH_EDITION, printingSource: "rule" }]);
  });

  await test.step("on a phone, the dialog fits the screen and shows the deck's rule", async () => {
    await page.setViewportSize(PHONE);
    await page.reload();
    await showPhoneStatistics(page);
    await page.getByRole("button", { name: title }).click();
    const dialog = page.getByRole("dialog", { name: title });
    await expect(
      dialog.getByRole("radio", { name: "A rule for this deck only" })
    ).toBeChecked();
    await expect(
      dialog.getByRole("button", { name: "Save", exact: true })
    ).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);
    await expect(dialog).toHaveCSS("opacity", "1");
    await page.screenshot(picture(PHONE.width));
  });

  await page.context().close();
});
