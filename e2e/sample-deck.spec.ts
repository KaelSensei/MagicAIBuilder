/**
 * A visitor's three starts on the landing page, and a sample deck opened
 * without an account (I-39 requirements 1.2, 1.3, 4.2 and 4.3).
 *
 * The Scryfall stand-in answers the sample's cards from the committed list,
 * with no rules text, cost or price: the journey proves which cards the deck
 * holds, not what they are.
 *
 * @module e2e/sample-deck
 */
import { expect, test } from "./fixtures";
import { deckCardRow, showDeckAs, visibleText } from "./helpers";

const HERO = "Ninety-nine cards, each for a reason.";
const SAMPLE = "Calling All Angels (sample)";

/** The guest's deck with one card, saved before the page reads it. */
const OWN_DECK = {
  id: "guest",
  name: "My brew",
  cards: [{ name: "Island" }],
};

test("a visitor opens the sample from the landing page, edits it and finds it again after a reload", async ({
  page,
}) => {
  let cardRequests = 0;
  page.on("request", (request) => {
    if (new URL(request.url()).hostname === "api.scryfall.com")
      cardRequests += 1;
  });
  await page.goto("/");
  await page
    .getByRole("region", { name: HERO })
    .getByRole("button", { name: "Open a sample deck" })
    .press("Enter");

  await expect(page).toHaveURL(/\/builder\/guest$/);
  await expect(page.getByRole("heading", { name: SAMPLE })).toBeVisible();
  await expect(
    page.getByText("The sample Calling All Angels is open")
  ).toBeVisible();
  await expect(visibleText(page, /^100\s*\/\s*100/).first()).toBeVisible();
  await expect(visibleText(page, "Giada, Font of Hope").first()).toBeVisible();
  // 71 printings, at most 75 to a request.
  expect(cardRequests).toBeLessThanOrEqual(2);

  await showDeckAs(page, "list");
  await deckCardRow(page, "Always Watching").click();
  await expect(visibleText(page, /^99\s*\/\s*100/).first()).toBeVisible();
  await page.reload();

  await expect(page.getByRole("heading", { name: SAMPLE })).toBeVisible();
  await expect(visibleText(page, /^99\s*\/\s*100/).first()).toBeVisible();
});

test("a guest who already has cards keeps them, and opens their deck again", async ({
  page,
}) => {
  await page.goto("/builder/guest");
  await expect(
    page.getByRole("region", { name: "Start this deck" })
  ).toBeVisible();
  await page.evaluate((own) => {
    const key = "magic-ai-builder:guest-deck:v1";
    const deck = JSON.parse(window.localStorage.getItem(key) ?? "{}");
    const card = {
      id: "island",
      oracleText: "",
      name: own.cards[0]?.name,
      quantity: 1,
      zone: "main",
      category: "land",
      cmc: 0,
      colorIdentity: ["U"],
      typeLine: "Basic Land — Island",
      manaCost: "",
      imageUri: "",
      artCropUri: "",
      price: null,
      isGameChanger: false,
      isBanned: false,
      notes: null,
    };
    window.localStorage.setItem(
      key,
      JSON.stringify({ ...deck, name: own.name, cards: [card] })
    );
  }, OWN_DECK);
  await page.goto("/");
  await page
    .getByRole("region", { name: HERO })
    .getByRole("button", { name: "Open a sample deck" })
    .click();
  await expect(page.getByRole("heading", { name: SAMPLE })).toBeVisible();

  await page.getByRole("button", { name: "Open again: My brew" }).click();

  await expect(page.getByRole("heading", { name: "My brew" })).toBeVisible();
  await expect(visibleText(page, /^1\s*\/\s*100/).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Open again: ${SAMPLE}` })
  ).toBeVisible();
});

test("a visitor's import start opens the import dialog without an account", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("region", { name: HERO })
    .getByRole("link", { name: "Import a list" })
    .click();

  await expect(
    page.getByRole("dialog", { name: "Import Decklist" })
  ).toBeVisible();
  await expect(page).toHaveURL(/\/builder\/guest$/);
});

test("the three starts fit a 360 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");

  await expect(
    page
      .getByRole("region", { name: HERO })
      .getByRole("button", { name: "Open a sample deck" })
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(0);
});
