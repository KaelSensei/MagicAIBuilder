/**
 * How a first-time visitor starts: no dialog opens by itself anywhere, and the
 * empty guest builder holds a start panel that leads to the search or to the
 * import; once it holds a card, a checklist says what a first deck still needs
 * (I-39 functional requirements 1.1, 2.2, 2.4, 3.1, 3.2, 5.1 and 5.2,
 * docs/product/specs/i39-first-run-activation-and-measurement.md).
 *
 * No `suppressOnboarding` here: the visitor is new on purpose.
 */
import { expect, test, type Page } from "@playwright/test";

/** The start panel, by the title it is named after. */
function startPanel(page: Page) {
  return page.getByRole("region", { name: "Start this deck" });
}

/** Scryfall's answer to the import's card lookup, which the browser sends. */
const COLLECTION = {
  object: "list",
  not_found: [],
  data: [
    {
      id: "00000000-0000-4000-8000-000000000263",
      name: "Sol Ring",
      type_line: "Artifact",
      cmc: 1,
      color_identity: [],
    },
  ],
};

/** Opens the guest builder and waits for the panel, which shows once the session has answered. */
async function openGuestBuilder(page: Page): Promise<void> {
  await page.goto("/builder/guest");
  await expect(startPanel(page)).toBeVisible();
}

test("a first-time visitor meets no dialog, on the landing page or in the guest builder", async ({
  page,
}) => {
  await page.goto("/");
  // A dialog would open from an effect once the page has hydrated, so wait
  // for the page to settle before asserting that none did.
  await page.waitForLoadState("networkidle");
  await expect(page.getByRole("dialog")).toHaveCount(0);

  // The click fails if a modal backdrop covers the page.
  await page
    .getByRole("region", { name: "Ninety-nine cards, each for a reason." })
    .getByRole("link", { name: "Start a guest deck", exact: true })
    .click();

  await expect(page).toHaveURL(/\/builder\/guest$/);
  await expect(startPanel(page)).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("the start panel leads to the commander search from the keyboard, and stays away once dismissed", async ({
  page,
}) => {
  await openGuestBuilder(page);
  const search = page.getByRole("textbox", { name: "Search cards" });
  await expect(search).not.toBeFocused();

  await startPanel(page)
    .getByRole("button", { name: "Choose a commander" })
    .press("Enter");
  await expect(search).toBeFocused();

  await startPanel(page)
    .getByRole("button", { name: "Dismiss the start panel" })
    .press("Enter");
  await expect(startPanel(page)).toHaveCount(0);

  // The panel shows once the session has answered, so its absence means nothing before that.
  const session = page.waitForResponse("**/api/auth/session");
  await page.reload();
  await (await session).finished();
  await expect(page.getByRole("heading", { name: "Guest Deck" })).toBeVisible();
  await expect(startPanel(page)).toHaveCount(0);
});

test("a guest imports a pasted list from the start panel, which then goes and moves nothing", async ({
  page,
}) => {
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify(COLLECTION),
    })
  );
  await openGuestBuilder(page);
  const sortByName = page.getByRole("button", { name: "Name" }).last();
  const before = await sortByName.boundingBox();

  await startPanel(page)
    .getByRole("button", { name: "Paste or import a list" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog
    .getByRole("textbox", { name: "Decklist to import" })
    .fill("Deck\n1 Sol Ring");
  await dialog.getByRole("button", { name: "Preview decklist" }).click();
  await dialog.getByRole("button", { name: "Import this preview" }).click();
  await expect(
    dialog.getByText("Successfully imported 1 cards.")
  ).toBeVisible();
  await page.keyboard.press("Escape");

  await expect(dialog).toBeHidden();
  await expect(startPanel(page)).toHaveCount(0);
  expect(await sortByName.boundingBox()).toEqual(before);
});

test("a Moxfield refusal leads to the paste tab in one press", async ({
  page,
}) => {
  await page.route("**/api/import/url", (route) =>
    route.fulfill({
      status: 422,
      contentType: "application/json",
      body: JSON.stringify({ error: "Refused", code: "moxfield_refused" }),
    })
  );
  await openGuestBuilder(page);
  await startPanel(page)
    .getByRole("button", { name: "Paste or import a list" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog.getByRole("button", { name: "From URL" }).click();
  await dialog
    .getByRole("textbox", { name: /moxfield publicId/ })
    .fill("https://moxfield.com/decks/abc123");
  await dialog.getByRole("button", { name: "Import", exact: true }).click();

  await dialog.getByRole("button", { name: "Paste the list instead" }).click();

  await expect(
    dialog.getByRole("textbox", { name: "Decklist to import" })
  ).toBeFocused();
});

test.describe("on a 360 px phone", () => {
  test.use({ viewport: { width: 360, height: 740 }, hasTouch: true });

  test("the panel fits the screen, and choosing a commander opens the Search tab", async ({
    page,
  }) => {
    await openGuestBuilder(page);
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    );
    expect(overflow).toBeLessThanOrEqual(0);

    // `tap` scrolls the action into view and fails if the tab bar covers it.
    await startPanel(page)
      .getByRole("button", { name: "Paste or import a list" })
      .tap();
    await expect(
      page.getByRole("dialog", { name: "Import Decklist" })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await startPanel(page)
      .getByRole("button", { name: "Choose a commander" })
      .tap();

    const search = page.getByRole("textbox", { name: "Search cards" });
    await expect(search).toBeVisible();
    await expect(search).toBeFocused();
  });
});

/** The guest's deck as this browser keeps it, with one card in it. */
async function keepGuestDeckWithOneCard(page: Page): Promise<void> {
  await page.goto("/builder/guest");
  await expect(startPanel(page)).toBeVisible();
  await page.evaluate(() => {
    const key = "magic-ai-builder:guest-deck:v1";
    const deck: { cards: unknown[] } = JSON.parse(
      window.localStorage.getItem(key) ?? "{}"
    );
    deck.cards = [
      {
        id: "island",
        oracleText: "",
        name: "Island",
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
      },
    ];
    window.localStorage.setItem(key, JSON.stringify(deck));
  });
  await page.reload();
}

/** The first deck checklist, by the title it is named after. */
function checklist(page: Page) {
  return page.getByRole("region", { name: /^Your first deck/ });
}

/** Opens the checklist, which starts folded, and checks that it leaves two thirds of the screen. */
async function openChecklist(page: Page): Promise<void> {
  const title = checklist(page).getByRole("button", {
    name: /^Your first deck/,
  });
  await expect(title).toHaveAttribute("aria-expanded", "false");

  await title.click();

  await expect(title).toHaveAttribute("aria-expanded", "true");
  const screenHeight = await page.evaluate(() => window.innerHeight);
  const box = await checklist(page).boundingBox();
  expect(box?.height).toBeLessThanOrEqual(screenHeight / 3);
}

test("a first deck's checklist leads to its tools, ticks a hand really drawn, and goes for good", async ({
  page,
}) => {
  await keepGuestDeckWithOneCard(page);
  await expect(checklist(page)).toContainText("1 of 5 done");
  await expect(checklist(page)).toContainText("Next: a commander to choose");
  await openChecklist(page);

  await checklist(page)
    .getByRole("button", { name: "Choose a commander" })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Search cards" })
  ).toBeFocused();
  await expect(checklist(page)).toContainText("1 of 5 done");

  const drawHand = checklist(page).getByRole("button", { name: "Draw a hand" });
  await drawHand.click();
  await page.getByRole("button", { name: "Draw opening hand" }).click();
  await page.keyboard.press("Escape");
  await expect(checklist(page)).toContainText("2 of 5 done");
  await expect(drawHand).toBeFocused();

  await checklist(page).getByRole("button", { name: "Hide for good" }).click();
  await expect(checklist(page)).toHaveCount(0);
  // The page refreshes cached answers in the background, so the network never counts as idle.
  const session = page.waitForResponse("**/api/auth/session");
  await page.reload();
  await (await session).finished();
  await expect(page.getByRole("heading", { name: "Guest Deck" })).toBeVisible();
  await expect(checklist(page)).toHaveCount(0);
});

test("the checklist opens on a phone in a third of the screen and never scrolls the page sideways", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await keepGuestDeckWithOneCard(page);

  await openChecklist(page);

  await expect(checklist(page).getByRole("listitem")).toHaveCount(5);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth
    )
  ).toBeLessThanOrEqual(0);
});
