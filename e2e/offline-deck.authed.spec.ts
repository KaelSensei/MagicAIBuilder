/**
 * The deck saved on a device (I-19 slices 2 to 6), in a real browser with a
 * real service worker: read in airplane mode from a cold start, and gone once
 * its owner signs out or another account signs in.
 *
 * The Docker stack serves the production build at http://localhost:3000 with
 * `next start`, which serves `public/offline-sw.js` at `/offline-sw.js`. A
 * browser treats localhost as secure, so the worker and Cache Storage work
 * there without HTTPS (https://developer.mozilla.org/docs/Web/API/Service_Worker_API,
 * read 2026-12-25).
 *
 * `context.route`, not `page.route`: once a deck is saved, a request may come
 * from the worker, which only the context sees.
 */
import type { BrowserContext, Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";
import { SHARED_ACCOUNT } from "./storage-state";

const DECK = "Basement Game Night";
const COMMANDER = "Krenko, Mob Boss";
const KRENKO_ID = "cd9fec9d-23c8-4d35-97c1-9499527198fb";
const MOUNTAIN_ID = "a3fb7228-e76b-4e96-a40e-20b5fed75685";

/** A 1 × 1 PNG: the stack cannot reach Scryfall's image host. */
const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64"
);

const PHONE = { width: 390, height: 844 };
const DESKTOP = { width: 1280, height: 720 };

const gridImage = (id: string) =>
  `https://cards.scryfall.io/grid/front/${id[0]}/${id[1]}/${id}.webp`;

const CARDS = [
  {
    scryfallId: KRENKO_ID,
    name: COMMANDER,
    manaCost: "{2}{R}{R}",
    cmc: 4,
    typeLine: "Legendary Creature — Goblin Warrior",
    oracleText:
      "{T}: Create X 1/1 red Goblin creature tokens, where X is the number of Goblins you control.",
    colorIdentity: ["R"],
    imageUri: gridImage(KRENKO_ID),
    category: "commander",
    quantity: 1,
    isCommander: true,
  },
  {
    scryfallId: MOUNTAIN_ID,
    name: "Mountain",
    manaCost: "",
    cmc: 0,
    typeLine: "Basic Land — Mountain",
    oracleText: "({T}: Add {R}.)",
    colorIdentity: ["R"],
    imageUri: gridImage(MOUNTAIN_ID),
    category: "land",
    quantity: 30,
  },
];

/** Saves the deck from My Decks, as a player does. */
async function saveDeck(page: Page, testInfo: TestInfo): Promise<void> {
  await page
    .context()
    .route("**/api/proxy-card-image**", (route) =>
      route.fulfill({ status: 200, contentType: "image/png", body: PIXEL })
    );
  await page.goto("/decks");
  await page
    .getByRole("button", { name: `Save ${DECK} for offline` })
    .first()
    .click();
  const dialog = page.getByRole("dialog", { name: `Read ${DECK} offline` });
  await expect(dialog.getByText(/^About .* MB to download$/)).toBeVisible();
  await page.screenshot({ path: testInfo.outputPath("before-download.png") });
  await dialog.getByRole("button", { name: /download$/i }).click();
  await expect(
    dialog.getByText(`${DECK} is saved on this device.`)
  ).toBeVisible({ timeout: 30_000 });
  await page.screenshot({ path: testInfo.outputPath("saved.png") });
}

/** Closes every page and opens a new one with no connection, as a phone taken out of a pocket. */
async function coldOpen(context: BrowserContext, path: string): Promise<Page> {
  await context.setOffline(true);
  const fresh = await context.newPage();
  for (const page of context.pages()) if (page !== fresh) await page.close();
  await fresh.goto(path);
  return fresh;
}

/** What the browser still holds of the saved deck. */
function offlineTraces(page: Page) {
  return page.evaluate(async () => ({
    caches: (await caches.keys()).filter((name) =>
      name.startsWith("magicaibuilder-offline-")
    ),
    keys: Object.keys(localStorage).filter((key) => key.includes(":offline-")),
    workers: (await navigator.serviceWorker.getRegistrations()).length,
  }));
}

const NO_TRACE = { caches: [], keys: [], workers: 0 };

test.describe("a saved deck in airplane mode", () => {
  for (const [name, viewport] of [
    ["desktop", DESKTOP],
    ["phone", PHONE],
  ] as const) {
    test(`opens from a cold start at any address, reads and enlarges a card (${name})`, async ({
      context,
      page,
      seededDeck,
    }, testInfo) => {
      await page.setViewportSize(viewport);
      await seededDeck.create({ name: DECK, cards: CARDS });
      await saveDeck(page, testInfo);

      const offline = await coldOpen(context, "/decks");
      await offline.setViewportSize(viewport);

      await expect(
        offline.getByRole("heading", { level: 1, name: DECK })
      ).toBeVisible();
      await expect(offline).toHaveURL(/\/offline\/en\?from=%2Fdecks$/);
      await expect(offline.getByText(/^Saved on /)).toBeVisible();
      await expect(offline.getByText("Read only")).toBeVisible();
      await expect(
        offline.getByRole("button", { name: "30 Mountain" })
      ).toBeVisible();
      await expect(
        offline.getByRole("button", { name: /edit|add|remove|rename/i })
      ).toHaveCount(0);
      await offline.screenshot({
        path: testInfo.outputPath(`offline-deck-${name}.png`),
        fullPage: true,
      });
      const overflow = await offline.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth
      );
      expect(overflow).toBe(0);

      await offline.getByRole("button", { name: COMMANDER }).click();
      const card = offline.getByRole("dialog", { name: COMMANDER });
      const picture = card.getByRole("img", { name: COMMANDER });
      await expect(picture).toBeVisible();
      expect(
        await picture.evaluate(
          (image) => image instanceof HTMLImageElement && image.naturalWidth
        )
      ).toBeGreaterThan(0);
      await card.getByRole("button", { name: "Larger image" }).click();
      await card.getByRole("button", { name: "Larger text" }).click();
      await expect(
        card.getByRole("button", { name: "Larger text" })
      ).toHaveAttribute("aria-pressed", "true");
      await offline.screenshot({
        path: testInfo.outputPath(`offline-card-${name}.png`),
      });
    });
  }

  test("gives the live site back as soon as there is a connection", async ({
    context,
    page,
    seededDeck,
  }, testInfo) => {
    await seededDeck.create({ name: DECK, cards: CARDS });
    await saveDeck(page, testInfo);
    const offline = await coldOpen(context, "/decks");
    await expect(
      offline.getByRole("heading", { level: 1, name: DECK })
    ).toBeVisible();

    await context.setOffline(false);
    await offline.getByRole("link", { name: /^Try that page again/ }).click();

    await expect(offline).toHaveURL(/\/decks$/);
    await expect(
      offline.getByRole("button", { name: "User menu" })
    ).toBeVisible();
  });
});

test.describe("a saved deck on a shared device", () => {
  test("is gone once its owner signs out", async ({
    context,
    page,
    seededDeck,
  }, testInfo) => {
    await seededDeck.create({ name: DECK, cards: CARDS });
    // Signing out ends the session for good, and the other specs hold the
    // shared one: this test signs in to the same account on its own.
    await context.clearCookies();
    await page.goto("/auth/signin");
    await page.fill("#email", SHARED_ACCOUNT.email);
    await page.fill("#password", SHARED_ACCOUNT.password);
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.waitForURL(/\/decks$/);
    await saveDeck(page, testInfo);
    expect((await offlineTraces(page)).caches).toHaveLength(1);

    await page.goto("/decks");
    await page.getByRole("button", { name: "User menu" }).click();
    await page.getByRole("button", { name: "Sign out" }).click();
    await page.waitForURL(/\/auth\/signin/);

    expect(await offlineTraces(page)).toEqual(NO_TRACE);
    await context.setOffline(true);
    await expect(page.goto("/offline/en")).rejects.toThrow();
  });

  test("is never shown to the next account, even when the session ended without a sign-out", async ({
    context,
    page,
    request,
    seededDeck,
  }, testInfo) => {
    await seededDeck.create({ name: DECK, cards: CARDS });
    await saveDeck(page, testInfo);

    const other = {
      name: "Next Player",
      email: "offline-next-player@test.local",
      password: "offline-next-player-password",
    };
    const created = await request.post("/api/auth/signup", { data: other });
    expect(created.ok() || created.status() === 409).toBe(true);
    await context.clearCookies();
    await page.goto("/auth/signin");
    await page.fill("#email", other.email);
    await page.fill("#password", other.password);
    await page.getByRole("button", { name: "Sign In", exact: true }).click();
    await page.waitForURL(/\/decks$/);

    expect(await offlineTraces(page)).toEqual(NO_TRACE);
    await page.goto("/offline/en");
    await expect(
      page.getByRole("heading", { name: "No deck is saved on this device" })
    ).toBeVisible();
    await expect(page.getByText(DECK)).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("next-account.png") });
  });

  test("is closed with no connection once its sign-in has ended", async ({
    context,
    page,
    seededDeck,
  }, testInfo) => {
    await seededDeck.create({ name: DECK, cards: CARDS });
    await saveDeck(page, testInfo);
    await page.evaluate(() => {
      const key = "magic-ai-builder:offline-copy:v1";
      const lease: unknown = JSON.parse(localStorage.getItem(key) ?? "{}");
      localStorage.setItem(
        key,
        JSON.stringify({ ...Object(lease), expiresAt: Date.now() - 1 })
      );
    });

    const offline = await coldOpen(context, "/offline/en");

    await expect(
      offline.getByRole("heading", { name: "The saved deck was deleted" })
    ).toBeVisible();
    await expect(offline.getByText(DECK)).toHaveCount(0);
    await offline.screenshot({
      path: testInfo.outputPath("sign-in-ended.png"),
    });
  });
});
