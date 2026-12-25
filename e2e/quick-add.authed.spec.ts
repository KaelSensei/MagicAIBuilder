/**
 * Quick add in the builder (I-37 slices 11.4 and 23): Ctrl+K, a card name and
 * Enter add the card, and a deck's name finds that deck, which opens by
 * keyboard. The cards come first even when a deck matches the line.
 *
 * Signed in, because the player's own decks are read only with a session. The
 * card search is answered here, so that one line matches a card and a deck.
 *
 * @module e2e/quick-add.authed
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { deckCardRow, fixtureCards, openDeckInListView } from "./helpers";

/** In the name of the card and of the deck, and of nothing else the account holds. */
const SHARED_WORD = "Zzquick";

const OPEN_DECK = `${SHARED_WORD} open deck`;
const OTHER_DECK = `${SHARED_WORD} Élan`;

const CARD = {
  id: "00000000-0000-4000-8000-000000000901",
  name: `${SHARED_WORD} Ring`,
  mana_cost: "{1}",
  cmc: 1,
  type_line: "Artifact",
  oracle_text: "",
  color_identity: [],
  prices: { usd: "1.50", usd_foil: null, eur: null },
};

/** Answers a search for the shared word alone with the card, any other with none. */
async function answerCardSearch(page: Page): Promise<void> {
  await page.route("**/api/cache/search**", async (route) => {
    const query = new URL(route.request().url()).searchParams.get("query");
    const data = query?.startsWith(`name:/${SHARED_WORD}/`) ? [CARD] : [];
    await route.fulfill({
      json: {
        hit: true,
        data: {
          object: "list",
          total_cards: data.length,
          has_more: false,
          data,
        },
      },
    });
  });
}

test("quick add adds a card on Enter, and opens another deck found by its name", async ({
  page,
  seededDeck,
}, testInfo) => {
  await answerCardSearch(page);
  const otherDeckId = await seededDeck.create({
    name: OTHER_DECK,
    cards: fixtureCards(1),
  });
  const openDeckId = await seededDeck.create({ name: OPEN_DECK });
  await openDeckInListView(page, openDeckId);

  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Quick add" });
  const field = palette.getByRole("combobox", { name: "Quick add" });
  const decks = palette.getByRole("group", { name: "Your decks" });

  // Typed at once, without waiting for the palette's code or pressing the field (I-71 slice 7).
  await test.step("the letters after Ctrl+K are typed in the line", async () => {
    await page.keyboard.type(SHARED_WORD);
    await expect(field).toHaveValue(SHARED_WORD);
  });

  await test.step("one line finds a card and a deck, the card first", async () => {
    await expect(decks.getByRole("option")).toHaveText([/Élan/]);
    await expect(
      palette.getByRole("group", { name: "Cards" }).getByRole("option")
    ).toHaveText([/Ring/]);
    await expect(palette.getByRole("option", { selected: true })).toContainText(
      "Ring"
    );
    await page.screenshot({
      path: testInfo.outputPath("quick-add-groups.png"),
    });
  });

  await test.step("the two groups fit a phone's width", async () => {
    const desktop = page.viewportSize();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(decks.getByRole("option")).toBeInViewport({ ratio: 1 });
    await page.screenshot({
      path: testInfo.outputPath("quick-add-groups-390.png"),
    });
    if (desktop) await page.setViewportSize(desktop);
  });

  await test.step("Enter adds the card and stays in the deck", async () => {
    await field.press("Enter");
    await expect(palette.getByRole("status")).toHaveText(
      `Added ${CARD.name} to Main.`
    );
    await expect(page).toHaveURL(new RegExp(`/builder/${openDeckId}`));
  });

  await test.step("a deck's name, without its accent, opens it by keyboard", async () => {
    await field.fill(`${SHARED_WORD} elan`);
    await expect(decks.getByRole("option", { selected: true })).toContainText(
      OTHER_DECK
    );
    await field.press("Enter");
    await expect(page).toHaveURL(new RegExp(`/builder/${otherDeckId}`));
    await expect(palette).toHaveCount(0);
    await expect(deckCardRow(page, "Fixture Card 0")).toBeVisible();
  });

  await test.step("the added card was kept", async () => {
    await page.goBack();
    await expect(deckCardRow(page, CARD.name)).toBeVisible();
  });
});
