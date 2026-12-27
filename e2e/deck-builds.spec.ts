/**
 * A player makes a build of their deck, edits it, finds the main build as it was, and finds the
 * build again after a reload (I-55 slice 3).
 *
 * An account of this test's own, with the real routes and database. The card search is answered
 * here with a recorded printing of Grizzly Bears.
 *
 * @module e2e/deck-builds
 */
import type { Page } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  deckCardRow,
  getThroughApi,
  openDeckInListView,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const ADDED = "Grizzly Bears";
const SWITCHER = "Main build: see the builds of this deck";
const MAIN = [
  {
    scryfallId: "00000000-0000-4000-8000-000000000551",
    name: "Forest",
    typeLine: "Basic Land — Forest",
    category: "land",
    quantity: 6,
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000552",
    name: "Llanowar Elves",
    typeLine: "Creature — Elf Druid",
    category: "creature",
    quantity: 1,
  },
] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** "6 Forest" and the like: the deck's own rows on the server. */
async function mainBuild(page: Page, deckId: string): Promise<string[]> {
  const answer = await getThroughApi(page.request, `/api/decks/${deckId}`);
  const deck: unknown = await answer.json();
  if (!isRecord(deck) || !Array.isArray(deck.cards)) return [];
  return deck.cards
    .filter(isRecord)
    .map(({ quantity, name }) => `${quantity} ${name}`)
    .sort();
}

test("a build is edited beside the main build, which stays as it was", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Mina",
    email: `deck-builds-${Date.now()}@test.local`,
    address: "203.0.113.64",
  });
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
  const picture = async (name: string) => {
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
  const deckId = await createDeckThroughApi(page.request, "Elves and friends");
  await addCardsThroughApi(page.request, deckId, MAIN);
  await openDeckInListView(page, deckId);
  const banner = page.getByRole("heading", {
    level: 1,
    name: "You are editing the build “Table B2”",
  });

  await test.step("they create a build from the main build", async () => {
    await expect(page.getByRole("button", { name: SWITCHER })).toBeVisible();
    await picture("main-build");
    await page.getByRole("button", { name: SWITCHER }).click();
    const dialog = page.getByRole("dialog", { name: "Builds of this deck" });
    await dialog.getByLabel("Name", { exact: true }).fill("Table B2");
    await picture("builds-dialog");
    await dialog.getByRole("button", { name: "Create the build" }).click();
    await expect(banner).toBeVisible();
    await expect(page).toHaveURL(/\?build=table-b2$/);
  });

  await test.step("they take a card out, change a number and add a card", async () => {
    await page
      .getByRole("button", { name: "Remove one Llanowar Elves" })
      .click();
    await page.getByRole("button", { name: "Remove one Forest" }).click();
    await expect(page.getByText("Main build: 6 copies")).toBeVisible();
    await expect(page.getByText("Out of this build (1)")).toBeVisible();

    await page.getByRole("button", { name: "Add a card" }).click();
    const palette = page.getByRole("dialog", { name: "Quick add" });
    await palette.getByRole("combobox", { name: "Quick add" }).fill(ADDED);
    await expect(palette.getByRole("option", { selected: true })).toContainText(
      ADDED
    );
    await page.keyboard.press("Enter");
    await expect(palette.getByRole("status")).toHaveText(
      `Added ${ADDED} to the build “Table B2” (Main deck).`
    );
    await page.keyboard.press("Escape");
    await expect(palette).toBeHidden();
    await expect(page.getByText("Added in this build")).toBeVisible();
    await expect(page.getByText("All changes saved")).toBeVisible();
    await picture("build-edited");
  });

  await test.step("the main build has not changed", async () => {
    expect(await mainBuild(page, deckId)).toEqual([
      "1 Llanowar Elves",
      "6 Forest",
    ]);
    await page.getByRole("button", { name: "Go to the main build" }).click();
    await expect(page.getByRole("button", { name: SWITCHER })).toBeFocused();
    await expect(deckCardRow(page, "Llanowar Elves")).toBeVisible();
    await expect(deckCardRow(page, ADDED)).toHaveCount(0);
  });

  await test.step("Back, then a reload, find the build as it was left", async () => {
    await page.goBack();
    await expect(banner).toBeVisible();
    await page.reload();
    await expect(banner).toBeVisible();
    await expect(page.getByText("Added in this build")).toBeVisible();
    await expect(page.getByText("Out of this build (1)")).toBeVisible();
  });

  await page.context().close();
});
