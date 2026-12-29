import { test, expect } from "./fixtures";
import { fixtureCards, suppressOnboarding } from "./helpers";

/**
 * The playtest engine, its store and the five zone components were all written
 * and unit-tested but never imported by anything outside their own tests — the
 * modal still ran the old hand-only hook. These tests exercise the wiring end to
 * end so the engine cannot silently become orphaned again.
 */
test.describe("Playtest mode", () => {
  test.beforeEach(async ({ page, seededDeck }) => {
    // A deck with cards is required: the builder's "New Deck" button creates an
    // empty one, and playtesting that draws no opening hand at all. The fixture
    // deletes the deck after each test.
    const deckId = await seededDeck.create({
      name: "Playtest Deck",
      cards: fixtureCards(20),
    });

    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);

    // The deck panel's own toolbar: the search panel has a "List view" toggle
    // too, but only while it shows results, so its position is not stable.
    await page
      .getByRole("toolbar", { name: "Deck view" })
      .getByRole("button", { name: "List view" })
      .click();
    // The builder lazy-loads the deck's cards after mount. Opening the
    // playtest before they arrive snapshots a short library, and the
    // opening hand comes up smaller than seven — the intermittent failure
    // this wait exists to prevent. The generous timeout is deliberate:
    // under full-suite parallelism the single next-dev process queues this
    // fetch behind the heavy proxy-export tests, and the default 5s was
    // observed timing out while the load was merely slow, not broken.
    await expect(page.getByRole("button", { name: "Move Fixture Card 0 to Considering" })).toBeVisible({
      timeout: 30_000,
    });

    // Targeted by title: the visible label collapses to an icon below the `sm`
    // breakpoint, so the accessible name is viewport-dependent.
    await page.getByRole("button", { name: "Playtest", exact: true }).click();
  });

  test("opens on the opening-hand prompt", async ({ page }) => {
    await expect(
      page.getByRole("button", { name: /draw opening hand/i })
    ).toBeVisible();
  });

  test("deals a hand and reveals the phase, life and board zones", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /draw opening hand/i }).click();

    // Phase tracker: every phase is listed, Draw is the active one.
    await expect(page.getByTestId("phase-Draw")).toHaveAttribute(
      "data-active",
      "true"
    );
    await expect(page.getByTestId("phase-Combat")).toBeVisible();

    // Commander life total.
    await expect(page.getByText("40", { exact: true })).toBeVisible();

    // Board zones.
    await expect(page.getByText(/No permanents in play/i)).toBeVisible();
    await expect(page.getByText(/Hand: \d+ cards/)).toBeVisible();
  });

  test("steps through phases and rolls over to the next turn", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /draw opening hand/i }).click();

    await page.getByRole("button", { name: /next phase/i }).click();
    await expect(page.getByTestId("phase-Main1")).toHaveAttribute(
      "data-active",
      "true"
    );

    await page.getByRole("button", { name: /next turn/i }).click();
    await expect(page.getByRole("heading", { name: "Turn 2" })).toBeVisible();
  });

  test("tracks life changes", async ({ page }) => {
    await page.getByRole("button", { name: /draw opening hand/i }).click();

    await page.getByRole("button", { name: "-5" }).click();
    await expect(page.getByText("35", { exact: true })).toBeVisible();

    await page.getByRole("button", { name: "+1" }).click();
    await expect(page.getByText("36", { exact: true })).toBeVisible();

    // The custom amount field is reached by its name, not its placeholder
    // (I-04 accessibility bundle 4).
    const customAmount = page.getByRole("spinbutton", {
      name: "Life to gain or lose",
    });
    await customAmount.fill("-3");
    await customAmount.press("Enter");
    await expect(page.getByText("33", { exact: true })).toBeVisible();
  });

  test("takes a free Commander mulligan, bottoms a chosen card on the next, and closes off once the turn advances", async ({
    page,
  }) => {
    const handHeading = page.getByText(/Hand: \d+ cards/);
    const mulligan = page.getByRole("button", { name: /^mulligan/i });

    await page.getByRole("button", { name: /draw opening hand/i }).click();
    await expect(handHeading).toHaveText("Hand: 7 cards");

    // CR 103.5c: in a multiplayer game the first mulligan is a free fresh seven.
    await mulligan.click();
    await expect(page.getByText(/1 mulligan/)).toBeVisible();
    await expect(handHeading).toHaveText("Hand: 7 cards");

    // The second one counts: a new seven, then one card of the player's choice
    // goes to the bottom before the game moves on.
    await mulligan.click();
    const choice = page.getByRole("group", { name: /choose 1 card to put on the bottom/i });
    await expect(choice).toBeVisible();
    await expect(page.getByRole("button", { name: /next turn/i })).toBeDisabled();

    await choice.getByRole("button", { pressed: false }).first().click();
    await page.getByRole("button", { name: "Put 1 card on the bottom" }).click();
    await expect(handHeading).toHaveText("Hand: 6 cards");
    await expect(page.getByText(/2 mulligans/)).toBeVisible();

    await page.getByRole("button", { name: /next turn/i }).click();
    await expect(mulligan).toBeDisabled();
  });

  // I-42 requirement 4.3, at the phone width of I-117: CR 103.5c gives a two-player Commander game
  // no free mulligan, and CR 103.8a no draw on turn 1.
  test("plays a two-player Commander game by the two-player rules, a restart included", async ({
    page,
  }, testInfo) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const handHeading = page.getByText(/Hand: \d+ cards/);
    await page
      .getByRole("checkbox", { name: "Multiplayer game (more than two players)" })
      .uncheck();
    await expect(
      page.getByText(/The first mulligan costs a card\. You go first/)
    ).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("two-players.png") });

    await page.getByRole("button", { name: /draw opening hand/i }).click();
    await expect(page.getByText("A game for two players")).toBeVisible();
    await page.getByRole("button", { name: /^mulligan/i }).click();
    await expect(
      page.getByRole("group", { name: /choose 1 card to put on the bottom/i })
    ).toBeVisible();

    await page.getByRole("button", { name: /restart/i }).click();
    await expect(page.getByText("A game for two players")).toBeVisible();
    await expect(handHeading).toHaveText("Hand: 7 cards");
    // Turn 2's own draw and no other: a multiplayer game would hold nine cards here.
    await page.getByRole("button", { name: /next turn/i }).click();
    await expect(handHeading).toHaveText("Hand: 8 cards");
  });

  test("restart deals a fresh seven-card hand", async ({ page }) => {
    const handHeading = page.getByText(/Hand: \d+ cards/);

    await page.getByRole("button", { name: /draw opening hand/i }).click();
    await page.getByRole("button", { name: /^mulligan/i }).click();
    await expect(page.getByText(/1 mulligan/)).toBeVisible();

    await page.getByRole("button", { name: /restart/i }).click();

    await expect(handHeading).toHaveText("Hand: 7 cards");
    await expect(page.getByText(/1 mulligan/)).toBeHidden();
  });

  // I-07, US-07-14-01, at the phone width of I-117.
  test("finds a card in the library on a phone and puts it onto the battlefield", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /draw opening hand/i }).click();
    await page.setViewportSize({ width: 360, height: 740 });
    await expect(page.getByText("Deck: 13")).toBeVisible();

    const search = page.getByRole("button", { name: "Search library" });
    expect((await search.boundingBox())?.height).toBeGreaterThanOrEqual(40);
    await search.click();

    const library = page.getByRole("dialog", { name: "Search your library" });
    const cards = library.getByRole("list", { name: "Other cards" });
    await expect(cards.getByRole("checkbox")).toHaveCount(13);
    const names = await cards.getByRole("listitem").allInnerTexts();
    expect(names).toEqual(
      [...names].sort((left, right) => left.localeCompare(right, "en"))
    );

    // A long library scrolls under the search: the way out stays on screen.
    await cards.getByRole("checkbox").first().hover();
    await page.mouse.wheel(0, 2000);
    await cards.getByRole("checkbox").last().click({ trial: true });
    await expect(
      library.getByRole("button", { name: "Close" })
    ).toBeInViewport({ ratio: 1 });

    await cards.getByRole("checkbox").nth(2).check();
    const put = library.getByRole("button", {
      name: "Put onto the battlefield",
      exact: true,
    });
    await expect(put).toBeInViewport({ ratio: 1 });
    expect((await put.boundingBox())?.height).toBeGreaterThanOrEqual(40);
    expect(
      await library.evaluate((sheet) => sheet.scrollWidth - sheet.clientWidth)
    ).toBe(0);
    await put.click();

    await expect(library).toBeHidden();
    await expect(page.getByText("Battlefield (1)")).toBeVisible();
    await expect(page.getByText("Deck: 12")).toBeVisible();
    await expect(
      page.getByText(`Put ${names[2]} from the library onto the battlefield`)
    ).toBeVisible();

    // The move is one step: one undo puts the card back.
    await page.getByRole("button", { name: "Undo", exact: true }).click();
    await expect(page.getByText("Battlefield (0)")).toBeVisible();
    await expect(page.getByText("Deck: 13")).toBeVisible();

    // Most tutors put the card into the hand: the player chooses it once.
    await search.click();
    await cards.getByRole("checkbox").nth(2).check();
    await library.getByRole("button", { name: "Hand", exact: true }).click();
    await library
      .getByRole("button", { name: "Put into your hand", exact: true })
      .click();
    await expect(page.getByText("Hand: 8 cards")).toBeVisible();
    await expect(page.getByText("Battlefield (0)")).toBeVisible();
    await expect(page.getByText("Deck: 12")).toBeVisible();
  });

  test("a mistaken step and a mistaken designation are corrected without an undo", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /draw opening hand/i }).click();
    const playtest = page.getByRole("dialog");
    const back = playtest.getByRole("button", { name: "Previous phase" });
    const next = playtest.getByRole("button", { name: "Next phase" });

    // Leaving the Draw step takes the turn-1 draw; going back and forward does not take it twice.
    await next.click();
    await expect(playtest.getByText("Hand: 8 cards")).toBeVisible();
    await back.click();
    await expect(playtest.getByTestId("phase-Draw")).toHaveAttribute(
      "data-active",
      "true"
    );
    await next.click();
    await expect(playtest.getByTestId("phase-Main1")).toHaveAttribute(
      "data-active",
      "true"
    );
    await expect(playtest.getByText("Hand: 8 cards")).toBeVisible();

    const designations = playtest.getByRole("region", {
      name: "Player counters and designations",
    });
    const correct = designations.getByRole("button", {
      name: "Correct: neither day nor night",
    });
    await expect(correct).toBeDisabled();
    await designations
      .getByRole("button", { name: "It becomes night", exact: true })
      .click();
    await expect(designations.getByText("It is night")).toBeVisible();
    await correct.click();
    await expect(
      designations.getByText("Neither day nor night", { exact: true })
    ).toBeVisible();
  });

  test("undo takes back the last move of cards and keeps the life noted since, and redo restores it", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /draw opening hand/i }).click();
    const playtest = page.getByRole("dialog");
    const bar = playtest.getByTestId("playtest-undo-bar");
    const undo = bar.getByRole("button", { name: "Undo", exact: true });
    const redo = bar.getByRole("button", { name: "Redo", exact: true });
    await expect(undo).toBeDisabled();
    await expect(redo).toBeDisabled();

    await playtest.getByRole("button", { name: "Draw card" }).click();
    await expect(playtest.getByText("Hand: 8 cards")).toBeVisible();
    await playtest.getByRole("button", { name: "-5", exact: true }).click();
    await expect(playtest.getByText("35", { exact: true })).toBeVisible();

    await undo.click();
    await expect(playtest.getByText("Hand: 7 cards")).toBeVisible();
    await expect(playtest.getByText("35", { exact: true })).toBeVisible();
    await expect(bar.getByRole("status")).toHaveText("Undone: Drew a card");
    await expect(undo).toBeDisabled();

    await page.keyboard.press("Control+Shift+Z");
    await expect(playtest.getByText("Hand: 8 cards")).toBeVisible();
    await expect(bar.getByRole("status")).toHaveText("Restored: Drew a card");
    await expect(redo).toBeDisabled();
  });

  // The default, for a game the player did not save (AC-07-148 covers one they did,
  // in `phone/playtest.authed.spec.ts`).
  test("closing discards the session instead of resuming it", async ({
    page,
  }) => {
    await page.getByRole("button", { name: /draw opening hand/i }).click();
    await page.getByRole("button", { name: /close playtest/i }).click();

    // Targeted by title: the visible label collapses to an icon below the `sm`
    // breakpoint, so the accessible name is viewport-dependent.
    await page.getByRole("button", { name: "Playtest", exact: true }).click();

    await expect(
      page.getByRole("button", { name: /draw opening hand/i })
    ).toBeVisible();
  });
});
