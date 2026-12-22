/**
 * Copying someone else's deck from the two pages that show it, `/share/{token}`
 * and `/deck/{id}`: the reader gets the copy, or the reason there is none (I-08).
 *
 * The browser of this project holds no session. The public page reads that and
 * treats it as a visitor. The share page asks the server, whose test bypass
 * signs the request in as the deck's owner: so the refusal of a private deck
 * and the copy of a public one are the real route's, and only the 401 a real
 * visitor meets there is answered by the test.
 *
 * Captures of each answer are saved with the test's results.
 *
 * @module e2e/deck-fork
 */
import type { Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import {
  fixtureCards,
  publishDeckThroughApi,
  shareDeckThroughApi,
  suppressOnboarding,
} from "./helpers";

/** The iPhone's width, and the smallest common Android one. */
const PHONE = { width: 390, height: 844 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

/** Checks that the page with its answer fits the narrow phone, then saves it. */
async function expectAnswerFits(
  page: Page,
  testInfo: TestInfo,
  name: string
): Promise<void> {
  await page.setViewportSize(NARROW_PHONE);
  await expectNoHorizontalScroll(page);
  await page.setViewportSize(PHONE);
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
}

test.describe("Copying someone else's deck", () => {
  test("a shared deck that is not public says why, and is copied once its owner publishes it", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create({
      name: "Shared Fork Journey",
      cards: fixtureCards(1),
    });
    const token = await shareDeckThroughApi(request, deckId);
    await suppressOnboarding(page);
    await page.setViewportSize(PHONE);
    await page.goto(`/fr/share/${token}`);
    await page.waitForLoadState("networkidle");
    const copyButton = page.getByRole("button", {
      name: "Créer une branche de ce deck",
    });

    await copyButton.click();
    await expect(
      page.getByText("Ce deck n’est pas public : il ne peut pas être copié.")
    ).toBeVisible();
    await expectAnswerFits(page, testInfo, "share-private");

    await publishDeckThroughApi(request, deckId);
    const copied = page.waitForResponse((response) =>
      response.url().endsWith(`/api/decks/${deckId}/fork`)
    );
    await copyButton.click();
    const { id }: { readonly id: string } = await (await copied).json();
    seededDeck.adopt(id);
    await expect(page).toHaveURL(new RegExp(`/fr/builder/${id}$`));
  });

  test("a signed-out reader of a shared deck is sent to sign up, and the address back is the deck's", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create({
      name: "Signed Out Fork Journey",
      cards: fixtureCards(1),
    });
    const token = await shareDeckThroughApi(request, deckId);
    await page.route(`**/api/decks/${deckId}/fork`, (route) =>
      route.fulfill({ status: 401, json: { error: "Unauthorized" } })
    );
    await suppressOnboarding(page);
    await page.setViewportSize(PHONE);
    await page.goto(`/fr/share/${token}`);
    await page.waitForLoadState("networkidle");

    await page
      .getByRole("button", { name: "Créer une branche de ce deck" })
      .click();
    const signUp = page.getByRole("link", { name: "Créer un compte" });
    await expect(signUp).toBeVisible();
    await expectAnswerFits(page, testInfo, "share-visitor");

    await signUp.click();
    await expect(page).toHaveURL(/\/fr\/auth\/signup\?/);
    expect(new URL(page.url()).searchParams.get("callbackUrl")).toBe(
      `/fr/share/${token}`
    );
  });

  test("a visitor of a public deck can press Fork and Save, and reads that both need an account", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create({
      name: "Public Fork Journey",
      cards: fixtureCards(1),
    });
    await publishDeckThroughApi(request, deckId);
    await suppressOnboarding(page);
    await page.setViewportSize(PHONE);
    await page.goto(`/fr/deck/${deckId}`);
    await page.waitForLoadState("networkidle");

    await page.getByRole("button", { name: "Dupliquer le deck" }).click();
    await expect(
      page.getByText("Il faut un compte pour copier ce deck.")
    ).toBeVisible();
    await page.getByRole("button", { name: "Enregistrer le deck" }).click();
    await expect(
      page.getByText("Il faut un compte pour enregistrer ce deck.")
    ).toBeVisible();
    await expectAnswerFits(page, testInfo, "public-visitor");
  });
});
