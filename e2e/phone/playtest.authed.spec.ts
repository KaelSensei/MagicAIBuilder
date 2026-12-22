/**
 * Playing a test game with a thumb (I-07, US-07-115; I-117 requirement 6.1): at 360 px every
 * control of the playtest is at least 44 px on a touch screen, nothing scrolls sideways, and the
 * player acts on several permanents at once. A saved version of the deck is played from its row
 * in the History panel (US-07-14-02).
 *
 * In French, whose labels are the longer ones; `playtest.spec.ts` plays in English.
 *
 * @module e2e/phone/playtest.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { fixtureCards } from "../helpers";
import { expectNoHorizontalScroll, openPhonePage } from "./phone-gate";

const TOUCH_TARGET = 44;

/** Opens the playtest of a deck whose cards have arrived; a game dealt earlier would be short. */
async function openPlaytest(page: Page, deckId: string): Promise<void> {
  await openPhonePage(page, `/fr/builder/${deckId}`);
  await page
    .getByRole("toolbar", { name: "Affichage du deck" })
    .getByRole("button", { name: "Vue liste" })
    .click();
  await expect(
    page.getByRole("button", {
      name: "Actions pour Fixture Card 0",
      exact: true,
    })
  ).toBeVisible({ timeout: 30_000 });
  await page.getByTitle("Tester ce deck").click();
}

/** Plays the first card of the hand. */
async function playACard(page: Page): Promise<void> {
  await page.getByRole("button", { name: "Dos de carte" }).first().click();
  await page.getByRole("button", { name: /Vers le champ de bataille/ }).click();
}

/** The playtest's controls a thumb could miss or whose text spills out, each with its size. */
function badControls(playtest: Locator): Promise<readonly string[]> {
  return playtest
    .locator("button, select, input:not([type=checkbox]), label:has(input)")
    .evaluateAll(
      (controls, target) =>
        controls.flatMap((control) => {
          if (!control.checkVisibility()) return [];
          const { width, height } = control.getBoundingClientRect();
          const spills =
            control.matches("button") &&
            control.scrollWidth > control.clientWidth + 1;
          // Half a pixel of rounding is no miss.
          if (!spills && width >= target - 0.5 && height >= target - 0.5)
            return [];
          const name =
            control.getAttribute("aria-label") ?? control.textContent ?? "";
          return [`${name}: ${Math.round(width)} × ${Math.round(height)}`];
        }),
      TOUCH_TARGET
    );
}

test(
  "a phone player acts on several permanents at once",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create({
      name: "Phone Playtest Deck",
      cards: fixtureCards(20),
    });
    await openPlaytest(page, deckId);
    const playtest = page.getByRole("dialog");
    const start = playtest.getByRole("button", {
      name: "Piocher la main de départ",
    });
    await expect(start).toBeVisible();
    expect(await badControls(playtest)).toEqual([]);

    await start.click();
    await playACard(page);
    await playACard(page);
    await expect(playtest.getByText("Champ de bataille (2)")).toBeVisible();
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);

    await playtest
      .getByRole("button", { name: "Sélectionner plusieurs" })
      .click();
    const actions = playtest.getByRole("group", {
      name: "Permanents sélectionnés",
    });
    await playtest
      .getByRole("checkbox", { name: /^Sélectionner Fixture/ })
      .first()
      .check();
    await expect(actions.getByText("1 sélectionné")).toBeVisible();
    // The form that records the result makes room for the board.
    await expect(playtest.getByTestId("playtest-result-bar")).toBeHidden();

    await actions.getByRole("button", { name: "Tout sélectionner" }).click();
    await actions.getByRole("button", { name: "Engager", exact: true }).click();
    await expect(
      playtest.getByRole("checkbox", { name: /, engagé$/ })
    ).toHaveCount(2);
    expect(await badControls(playtest)).toEqual([]);
    await expect(actions).toBeInViewport({ ratio: 1 });
    await expectNoHorizontalScroll(page);

    await actions.getByRole("button", { name: "Au cimetière" }).click();
    await expect(playtest.getByText("Champ de bataille (0)")).toBeVisible();
    await expect(playtest.getByText("Cimetière: 2 cartes")).toBeVisible();
    await expect(playtest.getByTestId("playtest-result-bar")).toBeVisible();

    await playtest
      .getByRole("button", { name: /Annuler la dernière action/ })
      .click();
    await expect(playtest.getByText("Champ de bataille (2)")).toBeVisible();
  }
);

test(
  "a phone player goldfishes a saved version of the deck",
  { tag: "@phone" },
  async ({ page, request, seededDeck }) => {
    const deckId = await seededDeck.create({
      name: "Phone Saved Version Deck",
      cards: fixtureCards(20),
    });
    const saved = await request.post(`/api/decks/${deckId}/snapshots`, {
      data: { name: "v1 budget, avant les coupes" },
    });
    expect(saved.ok(), await saved.text()).toBe(true);
    await openPhonePage(page, `/fr/builder/${deckId}`);
    await page.getByRole("button", { name: "Stats", exact: true }).click();
    await page.getByRole("button", { name: "Liste des snapshots" }).click();
    const play = page.getByRole("button", { name: "Tester ce snapshot" });
    await expect(play).toBeVisible();
    const box = await play.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect(box?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
    await play.click();

    const playtest = page.getByRole("dialog");
    await expect(
      playtest.getByText("Version sauvegardée : v1 budget, avant les coupes")
    ).toBeVisible();
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);

    // The start screen is taller than the phone, so it scrolls to its button.
    await playtest
      .getByRole("button", { name: "Piocher la main de départ" })
      .click();
    await expect(playtest.getByText("Main : 7 cartes")).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
);
