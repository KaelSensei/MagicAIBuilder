/**
 * The Stacks and Text views of a deck someone else built (I-37 requirement 2.8),
 * for a visitor without an account: the public page opened as stacks, a card
 * raised, the text copied, and the choice found again after a reload and on a
 * share link; then the printed page, which holds the text alone. The browser of this project holds no session; the
 * API calls run as the deck's owner through the server-side test bypass.
 *
 * @module e2e/public-deck-views
 */
import { expect, test } from "./fixtures";
import {
  chooseReaderView,
  publishDeckThroughApi,
  shareDeckThroughApi,
  suppressOnboarding,
  type DeckSeed,
} from "./helpers";

const DECK: DeckSeed = {
  name: "Public Deck Views",
  cards: [
    {
      scryfallId: "d0d33d52-3d28-4635-b985-51e126289259",
      name: "Atraxa, Praetors' Voice",
      category: "commander",
      isCommander: true,
      imageUri:
        "https://cards.scryfall.io/grid/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp",
    },
    {
      scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f",
      name: "Sol Ring",
      category: "artifact",
      imageUri:
        "https://cards.scryfall.io/grid/front/f/c/fc817e07-c1f3-469f-9cf7-0945dea7400f.webp",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000941",
      name: "Arcane Signet",
      category: "artifact",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000942",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 35,
    },
  ],
};

test.describe("The views of a deck someone else built", () => {
  test.beforeEach(async ({ page, context }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 1440, height: 900 });
  });

  test("a visitor looks at the stacks, opens a card, copies the text and finds the view again", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await publishDeckThroughApi(request, deckId);
    await page.goto(`/deck/${deckId}`);

    await chooseReaderView(page, "Stacks view");
    const stacks = page.getByRole("region", { name: "Stacks view" });
    const ring = stacks.getByRole("button", { name: "1 Sol Ring" });
    await expect(ring).toHaveAttribute("aria-expanded", "false");
    const places = () =>
      stacks.getByRole("listitem").evaluateAll((cards) =>
        cards.map((card) => {
          const { x, y, width, height } = card.getBoundingClientRect();
          return [x, y + window.scrollY, width, height]
            .map(Math.round)
            .join(" ");
        })
      );
    const atRest = await places();
    await ring.click();
    await expect(ring).toHaveAttribute("aria-expanded", "true");
    await expect(stacks.getByRole("img", { name: "Sol Ring" })).toBeVisible();
    expect(await places()).toEqual(atRest);
    await page.screenshot({
      path: testInfo.outputPath("public-stacks.png"),
      fullPage: true,
    });

    await chooseReaderView(page, "Text view");
    const text = page.getByRole("region", { name: "Text view" });
    await text.getByRole("button", { name: "Copy the list" }).click();
    await expect(text.getByRole("button", { name: "Copied" })).toBeVisible();
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    // The page reads the deck's rows in no given order, so neither does this.
    expect(copied.split("\n").toSorted()).toEqual(
      [
        "Commander",
        "1 Atraxa, Praetors' Voice",
        "",
        "Deck",
        "1 Sol Ring",
        "1 Arcane Signet",
        "35 Forest",
      ].toSorted()
    );
    await page.screenshot({
      path: testInfo.outputPath("public-text.png"),
      fullPage: true,
    });

    await page.reload();
    await expect(text).toContainText("38 cards");

    const token = await shareDeckThroughApi(request, deckId);
    await page.goto(`/share/${token}`);
    await expect(text).toContainText("38 cards");
    await chooseReaderView(page, "Stacks view");
    await expect(ring).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("shared-stacks.png"),
      fullPage: true,
    });
  });

  test("the page prints the text alone in the Text view", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await publishDeckThroughApi(request, deckId);
    await page.goto(`/deck/${deckId}`);
    await chooseReaderView(page, "Text view");
    const paper = page.locator("body > [data-deck-print]");
    await expect(paper).toBeHidden();

    await page.emulateMedia({ media: "print" });

    await expect(paper).toBeVisible();
    await expect(paper).toContainText("Commander · 38 cards");
    await expect(page.getByRole("main")).toBeHidden();
    await expect(page.getByRole("banner")).toBeHidden();
    await page.screenshot({ path: testInfo.outputPath("public-printed.png") });
  });
});
