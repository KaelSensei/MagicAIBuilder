/**
 * A visitor's three starts on the landing page, for a new visitor and for one
 * whose browser already holds a guest deck, and a sample deck opened without
 * an account (I-39 requirements 1.2, 1.3, 4.2 and 4.3).
 *
 * The Scryfall stand-in answers the sample's cards from the committed list,
 * with no rules text, cost or price: the journey proves which cards the deck
 * holds, not what they are.
 *
 * @module e2e/sample-deck
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { deckCardRow, showDeckAs, visibleText } from "./helpers";

const HERO = "Ninety-nine cards, each for a reason.";
const SAMPLE = "Calling All Angels (sample)";

/** What Scryfall and the deck store need to know of a card. */
const ISLAND = {
  id: "island",
  name: "Island",
  typeLine: "Basic Land — Island",
};
const TALRAND = {
  id: "talrand",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
};

/** Scryfall's answer to the import's card lookup, which the browser sends. */
const KRENKO_LOOKUP = {
  object: "list",
  not_found: [],
  data: [
    {
      id: "00000000-0000-4000-8000-000000000901",
      name: "Krenko, Mob Boss",
      type_line: "Legendary Creature — Goblin Warrior",
      cmc: 4,
      color_identity: ["R"],
    },
  ],
};

/** The ways in at the top of the landing page. */
function starts(page: Page): Locator {
  return page.getByRole("region", { name: HERO });
}

/** Leaves in this browser the guest deck "My brew": Talrand and one Island. */
async function keepOwnDeck(page: Page): Promise<void> {
  await page.goto("/builder/guest");
  await expect(
    page.getByRole("region", { name: "Start this deck" })
  ).toBeVisible();
  await page.evaluate(
    ({ island, talrand }) => {
      const key = "magic-ai-builder:guest-deck:v1";
      const deck = JSON.parse(window.localStorage.getItem(key) ?? "{}");
      const row = {
        oracleText: "",
        quantity: 1,
        zone: "main",
        category: "land",
        cmc: 0,
        colorIdentity: ["U"],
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
        JSON.stringify({
          ...deck,
          name: "My brew",
          commander: { ...row, ...talrand, category: "commander" },
          cards: [{ ...row, ...island }],
        })
      );
    },
    { island: ISLAND, talrand: TALRAND }
  );
}

/** The guest deck this browser keeps: its name, its commander and its cards. */
function keptDeck(page: Page) {
  return page.evaluate(() => {
    const deck = JSON.parse(
      window.localStorage.getItem("magic-ai-builder:guest-deck:v1") ?? "{}"
    );
    return {
      name: deck.name,
      commander: deck.commander?.name,
      cards: deck.cards?.map((card: { name: string }) => card.name),
    };
  });
}

/** "My brew" as `keepOwnDeck` left it. */
const OWN_DECK = {
  name: "My brew",
  commander: TALRAND.name,
  cards: [ISLAND.name],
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
  await starts(page)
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
  await keepOwnDeck(page);
  await page.goto("/");
  await starts(page)
    .getByRole("button", { name: "Open a sample deck" })
    .click();
  await expect(page.getByRole("heading", { name: SAMPLE })).toBeVisible();

  await page.getByRole("button", { name: "Open again: My brew" }).click();

  await expect(page.getByRole("heading", { name: "My brew" })).toBeVisible();
  await expect(visibleText(page, /^2\s*\/\s*100/).first()).toBeVisible();
  await expect(
    page.getByRole("button", { name: `Open again: ${SAMPLE}` })
  ).toBeVisible();
});

test("the blank start opens the deck a guest already has, as they left it", async ({
  page,
}) => {
  await keepOwnDeck(page);
  await page.goto("/");
  await starts(page).getByRole("link", { name: "Start a guest deck" }).click();

  await expect(page).toHaveURL(/\/builder\/guest$/);
  await expect(page.getByRole("heading", { name: "My brew" })).toBeVisible();
  await expect(visibleText(page, /^2\s*\/\s*100/).first()).toBeVisible();
  expect(await keptDeck(page)).toEqual(OWN_DECK);
});

test("the import start says what it does to the deck a guest already has, and changes it on confirmation only", async ({
  page,
}) => {
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({ json: KRENKO_LOOKUP })
  );
  await keepOwnDeck(page);
  await page.goto("/");
  await starts(page).getByRole("link", { name: "Import a list" }).click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog
    .getByRole("textbox", { name: "Decklist to import" })
    .fill("Commander\n1 Krenko, Mob Boss");
  await dialog.getByRole("button", { name: "Preview decklist" }).click();

  await expect(
    dialog.getByText("The list joins “My brew”, which already holds cards.")
  ).toBeVisible();
  await expect(
    dialog.getByText(/takes the place of: Talrand, Sky Summoner\./)
  ).toBeVisible();
  expect(await keptDeck(page)).toEqual(OWN_DECK);

  await dialog.getByRole("button", { name: "Import this preview" }).click();

  await expect
    .poll(() => keptDeck(page))
    .toEqual({ ...OWN_DECK, commander: "Krenko, Mob Boss" });
});

test("a visitor's import start opens the import dialog without an account", async ({
  page,
}) => {
  await page.goto("/");
  await starts(page).getByRole("link", { name: "Import a list" }).click();

  await expect(
    page.getByRole("dialog", { name: "Import Decklist" })
  ).toBeVisible();
  await expect(page).toHaveURL(/\/builder\/guest$/);
});

test("the three starts fit a 360 px phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");

  await expect(
    starts(page).getByRole("button", { name: "Open a sample deck" })
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(0);
});

for (const width of [360, 768, 1024, 1280]) {
  test(`the three starts have one size and stay inside a ${width} px window`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    // French has the longest labels of the two reviewed languages.
    await page.goto("/fr");
    const hero = page.locator("#top");
    const ways = [
      hero.getByRole("link", { name: "Créer un deck invité" }),
      hero.getByRole("link", { name: "Importer une liste" }),
      hero.getByRole("button", { name: "Ouvrir un deck d’exemple" }),
    ];

    const boxes = await Promise.all(ways.map((way) => way.boundingBox()));

    const sizes = boxes.map(
      (box) => box && [Math.round(box.width), Math.round(box.height)]
    );
    expect(sizes).toEqual([sizes[0], sizes[0], sizes[0]]);
    // The section clips what overflows, so the page's own width would not tell.
    for (const box of boxes) {
      expect((box?.x ?? 0) + (box?.width ?? Infinity)).toBeLessThanOrEqual(
        width
      );
    }
  });
}
