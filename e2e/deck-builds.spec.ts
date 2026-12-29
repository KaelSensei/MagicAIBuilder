/**
 * A player makes a build of their deck, edits it card by card and as text, finds the main build as
 * it was, and finds the build again when they come back (I-55 slice 3).
 *
 * An account of this test's own, with the real routes and database. The card search, the printings
 * and the card lookup are answered here with recorded printings of Grizzly Bears.
 *
 * @module e2e/deck-builds
 */
import type { Page, Request } from "@playwright/test";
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

/** The request that stores a build's edits. */
const isBuildEdit = (request: Request): boolean =>
  request.method() === "PATCH" &&
  /\/builds\/[^/]+\/cards$/.test(new URL(request.url()).pathname);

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
  await page.route("https://api.scryfall.com/cards/search**", (route) =>
    route.fulfill({
      json: {
        object: "list",
        total_cards: GRIZZLY_BEARS_PRINTINGS_RECORDED.length,
        has_more: false,
        data: GRIZZLY_BEARS_PRINTINGS_RECORDED,
      },
    })
  );
  // The names the saved list brings back to the main deck; each card takes the printing the deck has.
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({
      json: {
        object: "list",
        not_found: [],
        data: ["Llanowar Elves", "Forest"].map((name) => ({
          ...GRIZZLY_BEARS_PRINTINGS_RECORDED[0],
          name,
        })),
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

  const menuOf = async (name: string, action: string) => {
    await page
      .getByRole("button", { name: `More actions for ${name}` })
      .click();
    await page.getByRole("menuitem", { name: action, exact: true }).click();
  };

  await test.step("they give a card another printing", async () => {
    await menuOf(ADDED, "Change printing");
    const selector = page.getByRole("dialog", { name: ADDED });
    const printings = selector.getByRole("button", {
      name: new RegExp(`^${ADDED} — `),
    });
    await expect(printings).toHaveCount(
      GRIZZLY_BEARS_PRINTINGS_RECORDED.length
    );
    const saved = page.waitForRequest(isBuildEdit);
    await printings.last().click();
    expect((await saved).postData()).toContain('"printingSource":"explicit"');
    await expect(selector).toBeHidden();
    await expect(page.getByText("All changes saved")).toBeVisible();
  });

  await test.step("they move a card to the sideboard", async () => {
    await page.getByRole("button", { name: "More actions for Forest" }).click();
    await expect(page.getByRole("menu")).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("build-card-menu-1280.png"),
      animations: "disabled",
    });
    await page
      .getByRole("menuitem", { name: "Move to: Sideboard", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Sideboard (5)" })
    ).toBeVisible();
    await expect(page.getByText("All changes saved")).toBeVisible();
    await picture("build-card-moved");
  });

  await test.step("they save the whole list as text, and undo it at once", async () => {
    await page.getByRole("button", { name: "Bulk Edit" }).click();
    const dialog = page.getByRole("dialog", { name: "Bulk Edit: Table B2" });
    const list = dialog.getByRole("textbox", { name: "Decklist" });
    await expect(list).toHaveValue(`Deck\n1 ${ADDED}\n\nSideboard\n5 Forest`);
    await list.fill("6 Forest\n1 Llanowar Elves");
    await picture("build-bulk-edit");
    await dialog.getByRole("button", { name: "Save", exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByText("Same cards as the main build")).toBeVisible();
    await expect(page.getByText("All changes saved")).toBeVisible();

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(
      page.getByRole("heading", { name: "Sideboard (5)" })
    ).toBeVisible();
    await expect(page.getByText("All changes saved")).toBeVisible();
    expect(await mainBuild(page, deckId)).toEqual([
      "1 Llanowar Elves",
      "6 Forest",
    ]);
  });

  await test.step("the deck opens again on the build, until they leave it", async () => {
    await page.goto(`/en/builder/${deckId}`);
    await expect(banner).toBeVisible();
    await expect(page).toHaveURL(/\?build=table-b2$/);
    await page.getByRole("button", { name: "Go to the main build" }).click();
    await expect(page.getByRole("button", { name: SWITCHER })).toBeVisible();
    await page.goto(`/en/builder/${deckId}`);
    await expect(page.getByRole("button", { name: SWITCHER })).toBeVisible();
    await expect(banner).toHaveCount(0);
  });

  await page.context().close();
});
