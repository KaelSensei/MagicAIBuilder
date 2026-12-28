/**
 * A player who keeps the same deck twice makes one a build of the other (I-55 slice 8): from the
 * deck's own list of builds, then from the pairs My Decks finds when asked.
 *
 * An account of this test's own, with the real routes and database. The browser's reads of
 * printings are answered here.
 *
 * @module e2e/deck-build-from-deck
 */
import type { Page } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  type DeckCardSeed,
  getThroughApi,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const LEADER: DeckCardSeed = {
  name: "Ezuri, Renegade Leader",
  typeLine: "Legendary Creature — Elf Warrior",
  category: "commander",
  isCommander: true,
  scryfallId: "00000000-0000-4000-8000-000000000720",
};
const land = (name: string, quantity: number, id: number): DeckCardSeed => ({
  name,
  quantity,
  typeLine: `Basic Land — ${name}`,
  category: "land",
  scryfallId: `00000000-0000-4000-8000-00000000072${id}`,
});
/** Nine of the ten cards of each main deck are the same. */
const TABLE = [LEADER, land("Forest", 8, 1), land("Island", 2, 2)];
const SHOP = [
  LEADER,
  land("Forest", 8, 1),
  land("Island", 1, 2),
  land("Swamp", 1, 3),
];

async function answerCards(page: Page): Promise<void> {
  await page.route(
    "https://api.scryfall.com/cards/collection",
    async (route) => {
      const { identifiers } = route.request().postDataJSON();
      const data = identifiers.map((asked: { id?: string; name?: string }) => ({
        ...GRIZZLY_BEARS_PRINTINGS_RECORDED[0],
        ...asked,
        name:
          SHOP.find(({ scryfallId }) => scryfallId === asked.id)?.name ??
          asked.name,
      }));
      await route.fulfill({ json: { object: "list", not_found: [], data } });
    }
  );
}

/** The names and copies of a deck's own cards, to see that they stay. */
async function cardsOf(page: Page, deckId: string): Promise<unknown> {
  const answer = await getThroughApi(page.request, `/api/decks/${deckId}`);
  expect(answer.ok(), await answer.text()).toBe(true);
  const { cards } = await answer.json();
  return cards
    .map(({ name, quantity }: DeckCardSeed) => `${quantity} ${name}`)
    .sort();
}

test("a player makes a deck kept twice a build of the other", async ({
  browser,
}, testInfo) => {
  test.slow();
  const page = await newPlayer(browser, {
    name: "Ines",
    email: `deck-build-from-deck-${Date.now()}@test.local`,
    address: "203.0.113.84",
  });
  await answerCards(page);
  /** A picture of the page at each width, where nothing may stick out of it. */
  const pictures = async (name: string) => {
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [360, 740],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        animations: "disabled",
      });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  };

  const table = await createDeckThroughApi(page.request, "Elves, table");
  await addCardsThroughApi(page.request, table, TABLE);
  const shop = await createDeckThroughApi(page.request, "Elves, shop");
  await addCardsThroughApi(page.request, shop, SHOP);
  await createDeckThroughApi(page.request, "Modern elves", "modern");
  const shopCards = await cardsOf(page, shop);
  const tableCards = await cardsOf(page, table);

  await test.step("from the deck's builds, they start one from their other deck", async () => {
    await page.goto(`/en/builder/${table}`);
    await page
      .getByRole("button", { name: "Main build: see the builds of this deck" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Builds of this deck" });
    await dialog.getByLabel("Name", { exact: true }).fill("Shop night");
    await dialog
      .getByRole("radio", { name: "The cards of another of my decks" })
      .check();
    const source = dialog.getByRole("combobox", { name: "Deck to start from" });
    await expect(source.getByRole("option")).toHaveText([
      "Choose a deck",
      "Elves, shop",
    ]);
    await source.selectOption({ label: "Elves, shop" });
    await pictures("builder-from-deck-en");
    await dialog.getByRole("button", { name: "Create the build" }).click();
    await expect(
      dialog.getByText(
        /^The build “Shop night” is created\. “Elves, shop” has not changed/
      )
    ).toBeFocused();
    await pictures("builder-created-en");
    // The list above has the new build, with a button of the same name.
    await dialog
      .getByRole("button", { name: "Open Shop night" })
      .last()
      .click();
    await expect(page).toHaveURL(/\?build=shop-night$/);
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "You are editing the build “Shop night”",
      })
    ).toBeVisible();
    expect(await cardsOf(page, shop)).toEqual(shopCards);
  });

  await test.step("My Decks compares the decks once asked, not before", async () => {
    let searches = 0;
    page.on("request", (request) => {
      if (request.url().endsWith("/api/decks/near-duplicates")) searches++;
    });
    await page.goto("/en/decks");
    const find = page.getByRole("button", { name: "Find similar decks" });
    await expect(find).toBeVisible();
    await pictures("my-decks-en");
    expect(searches).toBe(0);
    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    expect((await find.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });

    await find.click();
    const dialog = page.getByRole("dialog", { name: "Similar decks" });
    await expect(dialog.getByText("1 pair of similar decks")).toBeVisible();
    await expect(
      dialog.getByText("90% in common: 9 of 10 cards")
    ).toBeVisible();
    await pictures("similar-decks-en");
  });

  await test.step("they choose the deck that keeps the build", async () => {
    const dialog = page.getByRole("dialog", { name: "Similar decks" });
    await dialog
      .getByRole("button", { name: /^Make one a build of the other: / })
      .click();
    await dialog.getByRole("radio", { name: "Elves, shop" }).check();
    await expect(dialog.getByLabel("Name", { exact: true })).toHaveValue(
      "Elves, table"
    );
    await pictures("similar-decks-choice-en");
    const create = dialog.getByRole("button", { name: "Create the build" });
    await expect(create).toHaveAttribute("aria-disabled", "false");
    await create.click();
    await expect(
      dialog.getByText(
        /^The build “Elves, table” is created\. “Elves, table” has not changed/
      )
    ).toBeFocused();
    await pictures("similar-decks-created-en");
    expect(await cardsOf(page, table)).toEqual(tableCards);
    await dialog
      .getByRole("link", { name: "Open the build in “Elves, shop”" })
      .click();
    await expect(page).toHaveURL(
      new RegExp(`/builder/${shop}\\?build=elves-table$`)
    );
  });

  await test.step("the same screens in French", async () => {
    await page.goto(`/fr/builder/${table}`);
    // The deck opens on the build viewed last (3.1).
    await page
      .getByRole("button", { name: "Aller à la configuration principale" })
      .click();
    await page
      .getByRole("button", {
        name: /^Configuration principale\s?: voir les configurations de ce deck$/,
      })
      .click();
    const builds = page.getByRole("dialog", {
      name: "Configurations de ce deck",
    });
    await builds
      .getByRole("radio", { name: "Les cartes d’un autre de mes decks" })
      .check();
    await expect(
      builds.getByRole("combobox", { name: "Deck de départ" })
    ).toBeVisible();
    await pictures("builder-from-deck-fr");

    await page.goto("/fr/decks");
    await page
      .getByRole("button", { name: "Chercher les decks similaires" })
      .click();
    const dialog = page.getByRole("dialog", { name: "Decks similaires" });
    await expect(dialog.getByText("1 paire de decks similaires")).toBeVisible();
    await dialog
      .getByRole("button", { name: /^Faire de l’un une configuration/ })
      .click();
    await expect(
      dialog.getByRole("group", { name: "Quel deck garde la configuration ?" })
    ).toBeVisible();
    await pictures("similar-decks-fr");
  });

  await page.context().close();
});
