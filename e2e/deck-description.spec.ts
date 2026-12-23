/**
 * Writing a deck's description: the editor, whose code loads on demand (I-71
 * slice 7), opens with the cursor in the text, saves with Ctrl+Enter and gives
 * focus back, and the text is still there after a reload.
 *
 * @module e2e/deck-description
 */
import { test, expect } from "./fixtures";
import { fixtureCards, openDeckInListView, waitForBuilder } from "./helpers";

test("a player writes the deck's description from the keyboard and finds it after a reload", async ({
  page,
  seededDeck,
}) => {
  const deckId = await seededDeck.create({
    name: "Deck Description",
    cards: fixtureCards(1),
  });
  await openDeckInListView(page, deckId);
  const editButton = page.getByRole("button", { name: "Edit description" });

  await editButton.press("Enter");
  const source = page
    .getByRole("dialog", { name: "Edit description" })
    .getByRole("textbox");
  await expect(source).toBeFocused();
  await page.keyboard.type("Go wide, then sacrifice the tokens.");
  const saved = page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      response.url().endsWith(`/api/decks/${deckId}`)
  );
  await page.keyboard.press("ControlOrMeta+Enter");
  expect((await saved).ok()).toBe(true);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(editButton).toBeFocused();

  await page.reload();
  await waitForBuilder(page);
  await expect(
    page.getByText("Go wide, then sacrifice the tokens.")
  ).toBeVisible();
});
