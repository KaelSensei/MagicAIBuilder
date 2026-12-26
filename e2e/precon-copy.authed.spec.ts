/**
 * A signed-in player opens a precon as a new deck of their account, then
 * chooses it on the precon's page to see what changed (I-17 slice 2).
 *
 * @module e2e/precon-copy.authed
 */
import { expect, test } from "./fixtures";
import { suppressOnboarding, waitForBuilder } from "./helpers";

test("a player's copy is a deck of their account, and compares equal to the sealed list", async ({
  page,
  seededDeck,
}) => {
  await suppressOnboarding(page);
  await page.goto("/precons/fdc-calling-all-angels");
  await page.getByRole("button", { name: "Open as my own deck" }).click();
  await expect(page).toHaveURL(/\/builder\/(?!guest)[^/]+$/);
  const deckId = new URL(page.url()).pathname.split("/").at(-1) ?? "";
  seededDeck.adopt(deckId);
  await waitForBuilder(page);

  await page.goto("/precons/fdc-calling-all-angels");
  const changes = page.getByRole("region", { name: "What I changed" });
  // By id: the account keeps decks of other runs, which may share a name.
  await changes.getByLabel("Your deck").selectOption(deckId);
  await changes
    .getByRole("button", { name: "Compare with the sealed list" })
    .click();

  await expect(changes.getByRole("status")).toHaveText(
    "No change: Calling All Angels holds the sealed list, card for card."
  );
});
