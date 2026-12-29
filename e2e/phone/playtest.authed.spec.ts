/**
 * Playing a test game with a thumb (I-07, US-07-115; I-117 requirement 6.1): at 360 px every
 * control of the playtest is at least 44 px on a touch screen, nothing scrolls sideways, and the
 * player acts on several permanents at once. The form that records the result stays folded until
 * it is asked for, and the undo and the redo under the board say what they did. A saved version of
 * the deck is played from its row in the History panel (US-07-14-02). The keep drill deals hands
 * to judge (US-07-119, US-07-120). A saved game is resumed after a reload, and forgotten once its
 * result is recorded (AC-07-148).
 *
 * In French, whose labels are the longer ones; `playtest.spec.ts` plays in English.
 *
 * @module e2e/phone/playtest.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  fixtureCards,
  showDeckAs,
  showPhoneStatistics,
  type DeckCardSeed,
} from "../helpers";
import { expectNoHorizontalScroll, openPhonePage } from "./phone-gate";

const TOUCH_TARGET = 44;

/** Opens the playtest of a deck whose cards have arrived; a game dealt earlier would be short. */
async function openPlaytest(page: Page, deckId: string): Promise<void> {
  await openPhonePage(page, `/fr/builder/${deckId}`);
  await showDeckAs(page, "list", "fr");
  await expect(
    page.getByRole("button", {
      name: "Actions pour Fixture Card 0",
      exact: true,
    })
  ).toBeVisible({ timeout: 30_000 });
  await page.getByRole("button", { name: "Tester", exact: true }).click();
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
    // Recording the result makes room for the board, down to its button.
    await expect(
      playtest.getByRole("button", { name: "Enregistrer le résultat" })
    ).toBeHidden();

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
    await expect(
      playtest.getByRole("button", { name: "Enregistrer le résultat" })
    ).toBeVisible();

    await playtest
      .getByRole("button", { name: "Annuler", exact: true })
      .click();
    await expect(playtest.getByText("Champ de bataille (2)")).toBeVisible();
  }
);

test(
  "a phone player keeps the screen for the game, and reads what an undo and a redo did",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create({
      name: "Phone Playtest Screen Deck",
      cards: fixtureCards(20),
    });
    await openPlaytest(page, deckId);
    const playtest = page.getByRole("dialog");
    await playtest
      .getByRole("button", { name: "Piocher la main de départ" })
      .click();

    // Folded, the form leaves at least three quarters of the screen to the game.
    const form = playtest.getByTestId("playtest-result-bar");
    const header = playtest.getByTestId("playtest-header");
    await expect(form).toBeHidden();
    const screenHeight = page.viewportSize()?.height ?? 0;
    expect((await header.boundingBox())?.height).toBeLessThan(screenHeight / 4);

    // The undo stays on screen wherever the board is scrolled, and names the step.
    await playACard(page);
    await expect(playtest.getByText("Champ de bataille (1)")).toBeVisible();
    const undo = playtest.getByRole("button", { name: "Annuler", exact: true });
    await expect(undo).toBeInViewport({ ratio: 1 });
    await undo.click();
    await expect(playtest.getByText("Champ de bataille (0)")).toBeVisible();
    await expect(
      playtest.getByText(
        /^Annulé\s: «\sVous avez déplacé Fixture Card \d+ de votre main vers le champ de bataille\s»$/
      )
    ).toBeInViewport({ ratio: 1 });
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);

    const bar = playtest.getByTestId("playtest-undo-bar");
    const redo = bar.getByRole("button", { name: "Rétablir", exact: true });
    await expect(redo).toBeInViewport({ ratio: 1 });
    await redo.click();
    await expect(playtest.getByText("Champ de bataille (1)")).toBeVisible();
    await expect(bar.getByRole("status")).toHaveText(
      /^Rétabli\s: «\sVous avez déplacé Fixture Card \d+ de votre main vers le champ de bataille\s»$/
    );
    await expect(redo).toBeDisabled();

    // Opened, folded and opened again, the form still holds what was typed.
    const record = playtest.getByRole("button", {
      name: "Enregistrer le résultat",
    });
    await record.click();
    const note = playtest.getByRole("textbox", { name: "Note du test de jeu" });
    await note.fill("Main lente");
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);
    await record.click();
    await expect(form).toBeHidden();

    // A save refused after the form was folded still says so.
    let refuse = (): void => undefined;
    const folded = new Promise<void>((resolve) => {
      refuse = resolve;
    });
    await page.route("**/playtest-sessions", async (route) => {
      if (route.request().method() !== "POST") return route.fallback();
      await folded;
      return route.fulfill({ status: 500, json: {} });
    });
    await record.click();
    await expect(note).toHaveValue("Main lente");
    await form.getByRole("button", { name: "Victoire" }).click();
    await record.click();
    refuse();
    await expect(playtest.getByRole("alert")).toHaveText(
      "Enregistrement impossible"
    );
    await expect(playtest.getByRole("alert")).toBeInViewport({ ratio: 1 });
    await expect(form).toBeHidden();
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
    await showPhoneStatistics(page, "fr");
    await page.getByRole("button", { name: "Liste des versions" }).click();
    const play = page.getByRole("button", { name: "Tester cette version" });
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

/**
 * Seven cards, so every hand of the drill is the whole main deck: three lands and one cheap ramp
 * piece, which the guide keeps as a first seven in bracket 3, the bracket of a new deck.
 */
function aHandToKeep(): readonly DeckCardSeed[] {
  return fixtureCards(7).map((card, index) => {
    if (index < 3)
      return { ...card, typeLine: "Basic Land — Forest", category: "land" };
    return index === 3
      ? { ...card, typeLine: "Artifact", category: "ramp" }
      : card;
  });
}

test(
  "a phone player drills keep or mulligan calls",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create({
      name: "Phone Keep Drill Deck",
      cards: aHandToKeep(),
    });
    const recorded: string[] = [];
    page.on("request", (request) => {
      const { pathname } = new URL(request.url());
      if (request.method() === "POST" && pathname.endsWith("playtest-sessions"))
        recorded.push(pathname);
    });
    await openPlaytest(page, deckId);
    const playtest = page.getByRole("dialog");
    await playtest
      .getByRole("button", { name: "Exercice : garder ou mulligan" })
      .click();

    // The whole hand and both answers fit the phone's screen, and no advice shows yet.
    await expect(
      playtest.getByRole("heading", { name: "Main 1 : première main de sept" })
    ).toBeInViewport({ ratio: 1 });
    await expect(
      playtest
        .getByRole("list", { name: "Cartes en main" })
        .getByRole("listitem")
    ).toHaveCount(7);
    const mulligan = playtest.getByRole("button", {
      name: "Mulligan",
      exact: true,
    });
    await expect(mulligan).toBeInViewport({ ratio: 1 });
    await expect(playtest.getByText(/Bracket 3/)).toHaveCount(0);
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);

    await mulligan.click();
    await expect(
      playtest.getByText("Vous faites un mulligan, mais le guide garde.")
    ).toBeInViewport({ ratio: 1 });
    await expect(
      playtest.getByText(/^Bracket 3, première main de sept\s: \+7,2/)
    ).toBeVisible();
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);

    await playtest
      .getByRole("button", { name: "Piocher la main gratuite" })
      .click();
    await expect(
      playtest.getByRole("heading", { name: "Main 2 : main de sept gratuite" })
    ).toBeInViewport({ ratio: 1 });
    await playtest.getByRole("button", { name: "Garder" }).click();
    await playtest.getByRole("button", { name: "Terminer l’exercice" }).click();

    await expect(
      playtest.getByText(/^1 sur 2 réponses comme le guide\s: 50/)
    ).toBeVisible();
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);
    expect(recorded).toEqual([]);

    await playtest.getByRole("button", { name: "Retour" }).click();
    await expect(
      playtest.getByRole("button", { name: "Piocher la main de départ" })
    ).toBeVisible();
  }
);

test(
  "a phone player saves a playtest, resumes it after a reload and records it once",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create({
      name: "Phone Saved Playtest Deck",
      cards: fixtureCards(20),
    });
    await openPlaytest(page, deckId);
    const playtest = page.getByRole("dialog");
    await playtest
      .getByRole("button", { name: "Piocher la main de départ" })
      .click();
    await playACard(page);
    await playtest.getByRole("button", { name: "Tour suivant" }).click();

    // The button is on screen wherever the board is scrolled, and says what it did.
    const save = playtest.getByRole("button", {
      name: "Sauvegarder la partie",
    });
    await expect(save).toBeInViewport({ ratio: 1 });
    await save.click();
    await expect(
      playtest.getByText(/^Partie sauvegardée dans ce navigateur\./)
    ).toBeInViewport({ ratio: 1 });
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);

    // The page is loaded again: the game comes from the browser, not from memory.
    await openPlaytest(page, deckId);
    await expect(
      playtest.getByText(/^Tour 2, 40 points de vie\. Sauvegardée le /)
    ).toBeVisible();
    expect(await badControls(playtest)).toEqual([]);
    await expectNoHorizontalScroll(page);
    const resume = playtest.getByRole("button", {
      name: "Reprendre la partie",
    });
    await resume.click();
    await expect(
      playtest.getByRole("heading", { name: "Tour 2" })
    ).toBeVisible();
    await expect(playtest.getByText("Champ de bataille (1)")).toBeVisible();
    await expect(
      playtest.getByText("Partie reprise. L’annulation repart d’ici.")
    ).toBeInViewport({ ratio: 1 });

    // Its result recorded, the game is over: it is not offered a second time.
    await playtest
      .getByRole("button", { name: "Enregistrer le résultat" })
      .click();
    await playtest.getByRole("button", { name: "Victoire" }).click();
    await expect(playtest).toBeHidden();
    await page.getByRole("button", { name: "Tester", exact: true }).click();
    await expect(
      playtest.getByRole("button", { name: "Piocher la main de départ" })
    ).toBeVisible();
    await expect(resume).toHaveCount(0);
  }
);
