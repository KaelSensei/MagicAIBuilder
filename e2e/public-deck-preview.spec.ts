/**
 * What a public deck shows someone who only has its link, against the real
 * database: its category names in the visitor's language, and the preview
 * image a chat app draws, with the fork's credit that must go once the
 * original is private (I-36 requirement 3.1). The browser holds no session;
 * the API calls run as the decks' owner through the server-side test bypass.
 *
 * @module e2e/public-deck-preview
 */
import type { APIRequestContext, Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  fixtureCards,
  publishDeckThroughApi,
  suppressOnboarding,
} from "./helpers";

/** Forks a public deck as the Playwright user, and returns the copy's id. */
async function forkThroughApi(
  request: APIRequestContext,
  deckId: string
): Promise<string> {
  const forked = await request.post(`/api/decks/${deckId}/fork`);
  expect(forked.ok(), await forked.text()).toBe(true);
  const { id }: { readonly id: string } = await forked.json();
  return id;
}

/** The path and query of the preview image the deck's page announces now. */
async function previewImageOf(page: Page, deckId: string): Promise<string> {
  await page.goto(`/deck/${deckId}`);
  const address = await page
    .locator('meta[property="og:image"]')
    .getAttribute("content");
  const { pathname, search } = new URL(address ?? "");
  return `${pathname}${search}`;
}

test.describe("A public deck seen from its link", () => {
  test("names the card categories in French to a French visitor, on a phone", async ({
    page,
    request,
    seededDeck,
  }) => {
    const [first, second] = fixtureCards(2);
    const deckId = await seededDeck.create({
      name: "Public Deck Categories",
      cards: [
        { ...first, category: "artifact" },
        { ...second, category: "land" },
      ],
    });
    await publishDeckThroughApi(request, deckId);
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(`/fr/deck/${deckId}`);

    await expect(
      page.getByRole("heading", { name: /^Artefacts/ })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /^Terrains/ })).toBeVisible();
  });

  test("previews a fork with its original's credit, until the original is private", async ({
    page,
    request,
    seededDeck,
  }) => {
    const originalId = await seededDeck.create({
      name: "Original Deck",
      cards: fixtureCards(1),
    });
    await publishDeckThroughApi(request, originalId);
    const forkId = await forkThroughApi(request, originalId);
    seededDeck.adopt(forkId);
    await publishDeckThroughApi(request, forkId);
    await suppressOnboarding(page);

    const creditedAddress = await previewImageOf(page, forkId);
    const credited = await request.get(creditedAddress);
    expect(credited.headers()["content-type"]).toBe("image/png");

    const hidden = await request.patch(`/api/decks/${originalId}`, {
      data: { isPublic: false },
    });
    expect(hidden.ok(), await hidden.text()).toBe(true);

    const uncreditedAddress = await previewImageOf(page, forkId);
    expect(uncreditedAddress).not.toBe(creditedAddress);
    const uncredited = await request.get(uncreditedAddress);
    expect(await uncredited.body()).not.toEqual(await credited.body());
  });
});
