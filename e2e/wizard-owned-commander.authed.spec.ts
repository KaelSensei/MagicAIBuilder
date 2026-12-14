/**
 * The deck wizard without the AI: the player picks a commander among the ones they own, starts
 * with only that card, and lands in the editor of a deck that holds it (I-54 slices 17 and 18).
 *
 * The browser's Scryfall search is stubbed to list one owned and one unowned commander, so the
 * spec shows the collection filter at work; their images answer from an inline SVG. The build
 * endpoint fails the test when it is called, since this path must spend no AI build.
 *
 * @module e2e/wizard-owned-commander
 */
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import { suppressOnboarding, waitForBuilder } from "./helpers";

const OWNED = {
  id: "00000000-0000-4000-8000-000000000701",
  name: "Wizard Commander Owned",
};
const NOT_OWNED = {
  id: "00000000-0000-4000-8000-000000000702",
  name: "Wizard Commander Not Owned",
};

/** A mono-blue legend as Scryfall's search lists it. */
function legend({ id, name }: typeof OWNED) {
  const image = `https://cards.scryfall.io/normal/front/0/0/${id}.jpg`;
  return {
    object: "card",
    id,
    oracle_id: id,
    name,
    layout: "normal",
    mana_cost: "{2}{U}",
    cmc: 3,
    type_line: "Legendary Creature — Merfolk Wizard",
    oracle_text: "Flying",
    colors: ["U"],
    color_identity: ["U"],
    power: "2",
    toughness: "2",
    image_uris: { small: image, normal: image, large: image, art_crop: image },
    prices: { usd: "1.00" },
    legalities: { commander: "legal" },
    set: "cmr",
    rarity: "rare",
  };
}

async function stubScryfall(page: Page): Promise<void> {
  await page.route("**/api/cache/search**", (route) =>
    route.fulfill({ json: { hit: false } })
  );
  await page.route("https://api.scryfall.com/cards/search**", (route) => {
    const query = new URL(route.request().url()).searchParams.get("q") ?? "";
    const data = query.includes("is:commander")
      ? [legend(NOT_OWNED), legend(OWNED)]
      : [];
    return route.fulfill({
      json: { object: "list", total_cards: data.length, has_more: false, data },
    });
  });
  await page.route("https://cards.scryfall.io/**", (route) =>
    route.fulfill({
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="223" height="310"></svg>',
    })
  );
}

test("starts a deck with only a commander the player owns, without the AI", async ({
  page,
  seededDeck,
  seededCollection,
}, testInfo) => {
  test.setTimeout(90_000);
  let aiBuilds = 0;
  await page.route("**/api/ai/build**", (route) => {
    aiBuilds += 1;
    return route.abort();
  });
  await seededCollection.add({ scryfallId: OWNED.id, name: OWNED.name });
  await suppressOnboarding(page);
  await stubScryfall(page);

  await page.goto("/decks");
  await page.getByRole("button", { name: "Build with AI" }).first().click();
  const wizard = page.getByRole("dialog");
  const next = wizard.getByRole("button", { name: "Continue", exact: true });
  await wizard.getByRole("button", { name: /Moderate/ }).click();
  await next.click();
  await wizard.getByRole("button", { name: /Blue/ }).click();
  await next.click();
  await wizard.getByRole("button", { name: /Control Counter/ }).click();
  await next.click();
  await wizard.getByRole("button", { name: /Bracket 3/ }).click();
  await next.click();

  await wizard
    .getByRole("button", { name: "Choose from the commanders you own" })
    .click();
  const owned = wizard.getByRole("list", { name: "Commanders you own" });
  await expect(owned.getByRole("button")).toHaveText([OWNED.name]);
  await owned.getByRole("button", { name: OWNED.name }).click();
  const start = wizard.getByRole("button", {
    name: "Start with only the commander",
  });
  await start.scrollIntoViewIfNeeded();
  await testInfo.attach("commander-step", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.setViewportSize({ width: 390, height: 844 });
  await start.scrollIntoViewIfNeeded();
  await testInfo.attach("commander-step-mobile", {
    body: await page.screenshot(),
    contentType: "image/png",
  });
  await page.setViewportSize({ width: 1280, height: 720 });

  await start.click();
  await page.waitForURL(/\/builder\/[^/]+$/);
  const deckId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  seededDeck.adopt(deckId);
  await waitForBuilder(page);

  // A fresh load shows what was stored, not what the store kept in memory.
  await page.reload();
  await waitForBuilder(page);
  await expect(
    page.getByRole("group", { name: OWNED.name, exact: true })
  ).toBeVisible();
  const stored = await page.request.get(`/api/decks/${deckId}`);
  expect(await stored.json()).toMatchObject({
    name: OWNED.name,
    commanderId: OWNED.id,
    cards: [{ name: OWNED.name, isCommander: true }],
  });
  expect(aiBuilds).toBe(0);
});
