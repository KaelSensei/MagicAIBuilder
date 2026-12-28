/**
 * A player adds a Game Changer to the main build and reads that it moved their Bracket 2 build;
 * the main build then changes on two cards that build had changed, and they review both with the
 * keyboard alone (I-55 slice 6).
 *
 * An account of this test's own, with the real routes and database. The card search and the
 * browser's reads of printings are answered here.
 *
 * @module e2e/deck-build-review
 */
import type { APIResponse, Locator, Page } from "@playwright/test";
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
import { setTouchScreen } from "./touch-screen";

const GAME_CHANGER = {
  ...GRIZZLY_BEARS_PRINTINGS_RECORDED[0],
  name: "Cyclonic Rift",
  game_changer: true,
};
const SEEDS = [
  { name: "Forest", typeLine: "Basic Land — Forest", quantity: 6 },
  { name: "Island", typeLine: "Basic Land — Island", quantity: 6 },
].map((card, index) => ({
  ...card,
  category: "land",
  scryfallId: `00000000-0000-4000-8000-00000000058${index}`,
}));

async function answerCards(page: Page): Promise<void> {
  const found = {
    object: "list",
    total_cards: 1,
    has_more: false,
    data: [GAME_CHANGER],
  };
  await page.route("**/api/cache/search**", (route) =>
    route.fulfill({ json: { hit: true, data: found } })
  );
  await page.route("https://api.scryfall.com/cards/search**", (route) =>
    route.fulfill({ json: found })
  );
  await page.route(
    "https://api.scryfall.com/cards/collection",
    async (route) => {
      const { identifiers } = route.request().postDataJSON();
      const data = identifiers.map((asked: { id?: string; name?: string }) => ({
        ...GAME_CHANGER,
        ...asked,
        name:
          SEEDS.find(({ scryfallId }) => scryfallId === asked.id)?.name ??
          GAME_CHANGER.name,
      }));
      await route.fulfill({ json: { object: "list", not_found: [], data } });
    }
  );
}

async function bodyOf(answer: APIResponse): Promise<Record<string, unknown>> {
  expect(answer.ok(), await answer.text()).toBe(true);
  const body: unknown = await answer.json();
  if (typeof body !== "object" || body === null) throw new Error("No body");
  return { ...body };
}

/** Gives a line of the main build that many copies, as another tab would. */
async function setMainCopies(
  page: Page,
  deckId: string,
  name: string,
  quantity: number
): Promise<void> {
  const { cards } = await bodyOf(
    await getThroughApi(page.request, `/api/decks/${deckId}`)
  );
  if (!Array.isArray(cards)) throw new Error("The deck has no cards");
  const card = cards.find((row) => row.name === name);
  await bodyOf(
    await page.request.patch(`/api/decks/${deckId}/cards/${card.id}`, {
      data: { quantity },
    })
  );
}

test("a player is told what the main build moved, and reviews the build by keyboard", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Noor",
    email: `deck-build-review-${Date.now()}@test.local`,
    address: "203.0.113.68",
  });
  await answerCards(page);
  /** A picture at each width, where nothing may stick out of the page. */
  const pictures = async (name: string, part: Locator) => {
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [360, 740],
    ] as const) {
      await page.setViewportSize({ width, height });
      await part.scrollIntoViewIfNeeded();
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        animations: "disabled",
      });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  };

  const deckId = await createDeckThroughApi(page.request, "Tides to review");
  await addCardsThroughApi(page.request, deckId, SEEDS);
  const builds = `/api/decks/${deckId}/builds`;
  const { mainFingerprint } = await bodyOf(
    await getThroughApi(page.request, builds)
  );
  const { build } = await bodyOf(
    await page.request.post(builds, {
      data: {
        name: "Table B2",
        source: { kind: "main" },
        targetBracket: 2,
        mainFingerprint,
      },
    })
  );
  if (typeof build !== "object" || build === null || !("id" in build)) {
    throw new Error("No build");
  }
  await bodyOf(
    await page.request.patch(`${builds}/${build.id}/cards`, {
      data: {
        mainFingerprint,
        edits: [
          { name: "Forest", quantity: 4 },
          { name: "Island", quantity: 3 },
        ].map((line) => ({
          kind: "setLine",
          zone: "main",
          card: null,
          ...line,
        })),
      },
    })
  );
  const list = page.getByRole("dialog", { name: "Builds of this deck" });

  await test.step("a Game Changer added to the main build is told of the build", async () => {
    await openDeckInListView(page, deckId);
    // The notice comes with the dialog's code: opened once, it is there.
    await page
      .getByRole("button", { name: "Main build: see the builds of this deck" })
      .click();
    await expect(
      list.getByText("2 differences from the main build")
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();

    await page.keyboard.press("Control+k");
    const palette = page.getByRole("dialog", { name: "Quick add" });
    await palette
      .getByRole("combobox", { name: "Quick add" })
      .fill(GAME_CHANGER.name);
    await expect(palette.getByRole("option", { selected: true })).toContainText(
      GAME_CHANGER.name
    );
    await page.keyboard.press("Enter");
    await expect(
      palette.getByText(`Added ${GAME_CHANGER.name} to Main.`)
    ).toBeVisible();
    // The dialog hides the page behind it from a reader: the row is looked for once it is closed.
    await page.keyboard.press("Escape");
    await expect(deckCardRow(page, GAME_CHANGER.name)).toBeAttached();

    const notice = page.getByText(
      /^The main build changed\. “Table B2”: now includes Cyclonic Rift, a Game Changer, estimated bracket 1 → 3/
    );
    await expect(notice).toBeVisible();
    await expect(notice).toContainText("above its target bracket 2");
    // Under the pointer, it stays while the pictures are taken.
    await notice.hover();
    await pictures("notice-after-save", notice);
  });

  await setMainCopies(page, deckId, "Forest", 9);
  await setMainCopies(page, deckId, "Island", 8);

  await test.step("the list says which build needs a review", async () => {
    await page.reload();
    await page
      .getByRole("button", { name: "Main build: see the builds of this deck" })
      .click();
    const flagged = list.getByText("Needs review: 2 changes to check");
    await expect(flagged).toBeVisible();
    await pictures("list-needs-review", flagged);
    await list.getByRole("button", { name: "Open Table B2" }).click();
  });

  const heading = page.getByRole("heading", { name: /^To check/ });
  const mineForest = page.getByRole("button", { name: "Forest: keep mine" });

  await test.step("every held card is named, with its choices at a finger's size", async () => {
    await expect(heading).toHaveText("To check (2)");
    await expect(
      page.getByText(
        "Forest (Main deck). Your change: 4 copies. Main build now: 9 copies."
      )
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Island: another number of copies" })
      .click();
    const field = page.getByLabel("Copies of Island in this build");
    await expect(field).toBeFocused();
    await pictures("to-check", heading);

    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    for (const control of [
      mineForest,
      page.getByRole("button", { name: "Forest: keep the main build’s" }),
      page.getByRole("button", { name: "Island: another number of copies" }),
      page.getByRole("button", { name: "Use this number" }),
      field,
    ]) {
      const box = await control.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await test.step("the keyboard alone settles both, and keeps its place", async () => {
    await mineForest.focus();
    await page.keyboard.press("Enter");
    await expect(heading).toHaveText("To check (1)");
    await expect(heading).toBeFocused();

    // The heading, then Island's three buttons, then its field, still open.
    for (let press = 0; press < 4; press++) await page.keyboard.press("Tab");
    await expect(
      page.getByLabel("Copies of Island in this build")
    ).toBeFocused();
    await page.keyboard.press("Control+a");
    await page.keyboard.type("5");
    await page.keyboard.press("Enter");
    await expect(heading).toBeHidden();
    await expect(page.locator(":focus")).toHaveAttribute(
      "data-focus-place",
      ""
    );
    await expect(page.getByText("Main build: 9 copies")).toBeVisible();
    await expect(page.getByText("Main build: 8 copies")).toBeVisible();
  });

  await test.step("marked as reviewed, the build then lists what changes in the main build", async () => {
    await page.getByRole("button", { name: "Mark as reviewed" }).press("Enter");
    await expect(
      page.getByText("The main build has not changed since your last review.")
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "The main build since your last review",
      })
    ).toBeFocused();

    await setMainCopies(page, deckId, "Island", 10);
    await page.reload();
    const count = page.getByText(
      "1 change in the main build since your last review."
    );
    await expect(count).toBeVisible();
    await page.getByText("See these changes").click();
    await expect(page.getByText("8 before, 10 after")).toBeVisible();
    await pictures("since-last-review", count);
  });

  await page.context().close();
});
