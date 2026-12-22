/**
 * My Decks for a player with more decks than one page of the listing (50):
 * every deck is reached, found, sorted and opened (I-01, the library filter
 * line of 2026-11-20).
 *
 * Every assertion on a deck reads only the decks the test seeds, because the
 * account keeps other decks from one run to the next.
 *
 * @module e2e/deck-library.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test, type SeededDecks } from "./fixtures";
import { getThroughApi, waitForBuilder } from "./helpers";

/** Five more than one page of the listing carries. */
const DECK_COUNT = 55;

/** The first deck seeded, so the oldest edit and the last one listed. */
const OLDEST = "Zzlibrary 01";

/** One transparent pixel, served in place of every commander's art. */
const PIXEL = Buffer.from(
  "R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7",
  "base64"
);

/** The name of the deck seeded in that place, counted from 1. */
function deckName(place: number): string {
  return `Zzlibrary ${String(place).padStart(2, "0")}`;
}

/** The art a deck's card shows: one address per deck, to tell them apart. */
function artOf(name: string): string {
  return `https://cards.scryfall.io/art_crop/front/${name.replace(" ", "-")}.jpg`;
}

/** Seeds the library: a red oldest deck, then blue ones. */
async function seedLibrary(seededDeck: SeededDecks): Promise<void> {
  for (let place = 1; place <= DECK_COUNT; place += 1) {
    const name = deckName(place);
    const isOldest = name === OLDEST;
    await seededDeck.create({
      name,
      cards: [
        {
          scryfallId: `00000000-0000-4000-8000-0000000008${String(place).padStart(2, "0")}`,
          name: isOldest ? "Krenko, Mob Boss" : "Talrand, Sky Summoner",
          category: "commander",
          isCommander: true,
          colorIdentity: isOldest ? ["R"] : ["U"],
          artCropUri: artOf(name),
        },
      ],
    });
  }
}

/** The seeded decks' headings, in the order the page lists them. */
function seededNames(page: Page): Locator {
  return page.getByRole("heading", { level: 3, name: /^Zzlibrary/ });
}

test("a player with 55 decks reaches, finds, sorts and opens the oldest one", async ({
  page,
  request,
  seededDeck,
}) => {
  // 55 decks to create and delete through the API, one after the other.
  test.slow();
  const artAsked = new Set<string>();
  await page.route("https://cards.scryfall.io/art_crop/**", async (route) => {
    artAsked.add(route.request().url());
    await route.fulfill({ contentType: "image/gif", body: PIXEL });
  });
  await seedLibrary(seededDeck);
  const listing = await getThroughApi(request, "/api/decks?limit=1");
  const { total }: { total: number } = await listing.json();

  await test.step("every deck is listed and counted", async () => {
    await page.goto("/decks");
    await expect(seededNames(page)).toHaveCount(DECK_COUNT);
    await expect(
      page.getByText(`${total} decks`, { exact: true })
    ).toBeVisible();
  });

  await test.step("the art of a deck far below is asked for on reaching it", async () => {
    await expect.poll(() => artAsked.size).toBeGreaterThan(0);
    expect(artAsked).not.toContain(artOf(OLDEST));
    await seededNames(page).last().scrollIntoViewIfNeeded();
    await expect.poll(() => artAsked.has(artOf(OLDEST))).toBe(true);
  });

  await test.step("the search, the colour filter and the sort read them all", async () => {
    const search = page.getByRole("searchbox", { name: /search/i });
    await search.fill(OLDEST);
    await expect(seededNames(page)).toHaveText([OLDEST]);
    await search.fill("");

    await page.getByRole("button", { name: "Filter", exact: true }).click();
    const red = page.getByRole("button", { name: "Red", exact: true });
    await red.click();
    await expect(seededNames(page)).toHaveText([OLDEST]);
    await red.click();

    await page
      .getByRole("combobox", { name: "Sort decks" })
      .selectOption("updatedAt:asc");
    await expect(seededNames(page)).toHaveCount(DECK_COUNT);
    await expect(seededNames(page).first()).toHaveText(OLDEST);
  });

  await test.step("a page that fails leaves the others, and a retry completes them", async () => {
    const secondPage = "**/api/decks?page=1&*";
    await page.route(secondPage, (route) =>
      route.fulfill({ status: 500, json: { error: "Failed to fetch decks" } })
    );
    await page.reload();
    const notice = page
      .getByRole("alert")
      .filter({ hasText: "of your decks could not be loaded" });
    await expect(notice).toBeVisible();
    await expect(
      page.getByText(`${total} decks`, { exact: true })
    ).toBeVisible();

    await page.unroute(secondPage);
    await notice.getByRole("button", { name: "Retry" }).click();
    await expect(seededNames(page)).toHaveCount(DECK_COUNT);
    await expect(notice).toHaveCount(0);
  });

  await test.step("the oldest deck opens, and again after a reload", async () => {
    await page.getByRole("link", { name: OLDEST, exact: true }).click();
    await waitForBuilder(page);
    await page.reload();
    await waitForBuilder(page);
    await page.waitForLoadState("networkidle");
    await expect(
      page.getByRole("button", { name: OLDEST, exact: true })
    ).toBeVisible();
  });
});
