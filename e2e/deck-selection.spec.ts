/**
 * Selecting several cards of the main deck (I-37 slice 9): a player ticks
 * cards with the mouse, removes them together, moves others and takes that back
 * with one Ctrl+Z, files others under a category and takes that back too, and
 * finds each result saved after a reload. Ctrl+A ticks every card once the
 * focus is in the deck.
 *
 * @module e2e/deck-selection
 */
import type { Page } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  deckCardRow,
  fixtureCards,
  openDeckInListView,
  reloadDeckIntoListView,
  type DeckSeed,
} from "./helpers";

/** Twelve cards, "Fixture Card 0" to "Fixture Card 11". */
const DECK: DeckSeed = { name: "Deck Selection", cards: fixtureCards(12) };

const box = (page: Page, name: string) =>
  page.getByRole("button", { name: `Select ${name}`, exact: true });
const tickedBoxes = (page: Page) =>
  page.getByRole("button", { name: /^Select Fixture Card/, pressed: true });
const mainTab = (page: Page, count: number) =>
  page.getByRole("button", { name: new RegExp(`^Main \\(${count}\\)`) });

test.describe("Select several cards of the main deck", () => {
  test("removes a range in one go, takes back a move with one Ctrl+Z, and saves both", async ({
    page,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await openDeckInListView(page, deckId);

    await page.getByRole("button", { name: "Select several" }).click();
    const boxes = page.getByRole("button", { name: /^Select Fixture Card/ });
    await boxes.nth(2).click();
    await boxes.nth(5).click({ modifiers: ["Shift"] });
    await expect(page.getByText("4 cards selected")).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("deck-selection.png") });

    // The cards leave the screen before their removal is saved, and a reload
    // would drop the requests still waiting.
    const removals: number[] = [];
    page.on("response", (response) => {
      if (response.request().method() !== "DELETE") return;
      if (response.url().includes(`/api/decks/${deckId}/cards/`)) {
        removals.push(response.status());
      }
    });
    await page.getByRole("button", { name: "Delete", exact: true }).click();
    await expect(mainTab(page, 8)).toBeVisible();
    await expect.poll(() => removals).toEqual([200, 200, 200, 200]);
    await reloadDeckIntoListView(page);
    await expect(mainTab(page, 8)).toBeVisible();

    for (const name of ["Fixture Card 0", "Fixture Card 1"]) {
      await deckCardRow(page, name)
        .locator("xpath=..")
        .getByText(name, { exact: true })
        .click({ modifiers: ["ControlOrMeta"] });
    }
    await expect(tickedBoxes(page)).toHaveCount(2);
    await page.getByRole("button", { name: "→ Considering" }).click();
    await expect(mainTab(page, 6)).toBeVisible();

    await page.keyboard.press("ControlOrMeta+z");
    await expect(mainTab(page, 8)).toBeVisible();
    await expect(page.getByText("Undo applied")).toBeVisible();
    await reloadDeckIntoListView(page);
    await expect(mainTab(page, 8)).toBeVisible();
    await expect(box(page, "Fixture Card 0")).toHaveCount(0);
  });
});

test.describe("File several cards under a category", () => {
  test("files a range under Ramp in one go, and one Ctrl+Z files it back, saved both times", async ({
    page,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await openDeckInListView(page, deckId);
    const ramp = page.getByRole("button", { name: /^Ramp\b/, expanded: true });
    const saves: number[] = [];
    page.on("response", (response) => {
      if (response.request().method() !== "PATCH") return;
      if (response.url().includes(`/api/decks/${deckId}/cards/`)) {
        saves.push(response.status());
      }
    });

    await page.getByRole("button", { name: "Select several" }).click();
    const boxes = page.getByRole("button", { name: /^Select Fixture Card/ });
    await boxes.nth(1).click();
    await boxes.nth(3).click({ modifiers: ["Shift"] });
    await page.getByRole("button", { name: "Category", exact: true }).click();
    const choices = page.getByRole("group", { name: "Category", exact: true });
    await expect(choices).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("bulk-category.png") });
    await choices.getByRole("button", { name: "Ramp", exact: true }).click();

    await expect(ramp).toContainText("3");
    await expect(page.getByText("3 cards are now under Ramp.")).toBeVisible();
    await expect(tickedBoxes(page)).toHaveCount(0);
    await expect.poll(() => saves).toEqual([200, 200, 200]);
    await reloadDeckIntoListView(page);
    await expect(ramp).toContainText("3");

    // The undo stack does not outlive a reload, so the undo is of a new change.
    await page.getByRole("button", { name: "Select several" }).click();
    await page.getByRole("button", { name: "Select all", exact: true }).click();
    await page.getByRole("button", { name: "Category", exact: true }).click();
    await choices.getByRole("button", { name: "Protection" }).click();
    await expect(ramp).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(page.getByText("Undo applied")).toBeVisible();
    await expect(ramp).toContainText("3");
    await reloadDeckIntoListView(page);
    await expect(ramp).toContainText("3");
  });
});

test.describe("Select every card with Ctrl+A", () => {
  test("ticks the whole deck after a click in it, and leaves a text field its own Ctrl+A", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(DECK);
    await openDeckInListView(page, deckId);

    await deckCardRow(page, "Fixture Card 3")
      .locator("xpath=..")
      .getByText("Fixture Card 3", { exact: true })
      .click();
    await page.keyboard.press("ControlOrMeta+a");
    await expect(tickedBoxes(page)).toHaveCount(12);
    await expect(page.getByText("12 cards selected")).toBeVisible();

    await page.getByRole("button", { name: "Done", exact: true }).click();
    await page.getByRole("button", { name: "Find a card" }).click();
    const words = page.getByRole("searchbox", {
      name: "Name, type or rules text",
    });
    await words.fill("Card 1");
    await page.keyboard.press("ControlOrMeta+a");
    await expect(tickedBoxes(page)).toHaveCount(0);
    await page.keyboard.press("Backspace");
    await expect(words).toHaveValue("");
  });
});

test.describe("Take back a removal", () => {
  test("a card comes back with its note, on screen and after a reload", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create({
      name: "Undo Keeps The Note",
      cards: fixtureCards(2),
    });
    await openDeckInListView(page, deckId);
    const addNote = page.getByRole("button", {
      name: "Add a note to Fixture Card 0",
    });
    const noted = page.getByRole("button", {
      name: "Edit the note on Fixture Card 0",
    });

    await addNote.click();
    await page
      .getByRole("textbox", { name: /Fixture Card 0/ })
      .fill("Borrowed from Ana");
    await page.keyboard.press("ControlOrMeta+Enter");
    await expect(noted).toHaveAttribute("title", "Borrowed from Ana");

    await deckCardRow(page, "Fixture Card 0").click();
    await expect(noted).toHaveCount(0);
    await page.keyboard.press("ControlOrMeta+z");
    await expect(page.getByText("Undo applied")).toBeVisible();
    await expect(noted).toHaveAttribute("title", "Borrowed from Ana");

    await reloadDeckIntoListView(page);
    await expect(noted).toHaveAttribute("title", "Borrowed from Ana");
  });
});
