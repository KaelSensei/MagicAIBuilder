/**
 * A signed-in player reports another player's comment, on a phone and in
 * French, from the button to the reference (I-38 slice 8). The route, its
 * rules and the database are the app's own.
 *
 * @module e2e/report-item.authed
 */
import { test, expect } from "./fixtures";
import { seedPublicDeck, suppressOnboarding } from "./helpers";

test("a player reports a comment and gets a reference", async ({
  page,
  playwright,
  baseURL,
}, testInfo) => {
  // Without cookies, the gate's test-mode account writes: another player.
  const author = await playwright.request.newContext({
    baseURL,
    storageState: { cookies: [], origins: [] },
  });
  const { deckId } = await seedPublicDeck(author, "reportauthor");
  const comment = await author.post(`/api/community/decks/${deckId}/comments`, {
    data: { body: "Achetez vos cartes sur mon site." },
  });
  expect(comment.status()).toBe(201);
  await author.dispose();

  await suppressOnboarding(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/fr/deck/${deckId}`);
  await page
    .getByRole("button", { name: "Signaler le commentaire", exact: true })
    .click();

  const dialog = page.getByRole("dialog", { name: "Signaler ce commentaire" });
  await dialog.getByRole("combobox", { name: "Motif" }).selectOption("spam");
  await dialog
    .getByRole("textbox", { name: "Quel est le problème ?" })
    .fill("Ce commentaire fait de la publicité.");
  await dialog.getByRole("checkbox").check();
  await page.screenshot({
    path: testInfo.outputPath("report-comment-390.png"),
    animations: "disabled",
  });
  await dialog.getByRole("button", { name: "Envoyer le signalement" }).click();

  await expect(dialog.getByText("Signalement envoyé")).toBeVisible();
  // The colon follows a no-break space in French, so only the code is matched.
  await expect(dialog.getByText(/R-\w{8}/)).toBeVisible();
});
