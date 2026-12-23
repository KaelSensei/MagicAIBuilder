/**
 * The folders of My Decks on a phone, in French: a folder the network lost
 * says so and is created at the second press, a name already used says so, a
 * folder is renamed and deleted in the app's own dialogs, and the decks of a
 * deleted folder are under "Sans dossier" at once (I-01).
 *
 * Captures of the answers are saved with the test's results.
 *
 * @module e2e/deck-folders.authed
 */
import { expect, test } from "./fixtures";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { fixtureCards, suppressOnboarding } from "./helpers";

const FOLDER = "Dossier du parcours";
const RENAMED = "Ligue du jeudi";
const DECK = "Folder Journey Deck";

test("folder changes answer, and a deleted folder gives its decks back", async ({
  page,
  seededDeck,
}, testInfo) => {
  await seededDeck.create({ name: DECK, cards: fixtureCards(1) });
  await suppressOnboarding(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/fr/decks");
  const deck = page.getByRole("heading", { name: DECK });
  await expect(deck).toBeVisible();
  await page.getByRole("button", { name: "Organiser" }).click();
  const create = page.getByRole("button", { name: "Créer", exact: true });
  const tab = page.getByRole("button", { name: FOLDER });
  const renamedTab = page.getByRole("button", { name: RENAMED });

  await test.step("a folder lost by the network", async () => {
    await page
      .getByRole("textbox", { name: "Nom du nouveau dossier" })
      .fill(FOLDER);
    await page.route(
      "**/api/deck-folders",
      (route) =>
        route.request().method() === "POST" ? route.abort() : route.fallback(),
      { times: 1 }
    );
    await create.click();
    await expect(
      page.getByText("Le dossier n’a pas été créé. Réessayez.")
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("folder-not-created.png"),
    });
    await create.click();
    await expect(tab).toBeVisible();
  });

  await test.step("a name already used", async () => {
    await page
      .getByRole("textbox", { name: "Nom du nouveau dossier" })
      .fill(FOLDER);
    await create.click();
    const answer = page.getByText("Vous avez déjà un dossier de ce nom.");
    await expect(answer).toBeVisible();
    // Beside the button that was pressed: nobody has to scroll to learn it.
    await expect(answer).toBeInViewport({ ratio: 1 });
    await page.setViewportSize({ width: 360, height: 780 });
    await expectNoHorizontalScroll(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath("folder-name-taken.png"),
    });
  });

  await test.step("a folder renamed in the app's own dialog", async () => {
    await page
      .getByRole("combobox", { name: "Dossier à gérer" })
      .selectOption(FOLDER);
    await page.getByRole("button", { name: "Renommer le dossier" }).click();
    const question = page.getByRole("dialog", { name: `Renommer ${FOLDER}` });
    const field = question.getByRole("textbox", { name: "Nom du dossier" });
    await expect(field).toBeFocused();
    await expect(field).toHaveValue(FOLDER);
    await expectNoHorizontalScroll(page);
    await field.fill(RENAMED);
    await field.press("Enter");
    await expect(question).toHaveCount(0);
    await expect(renamedTab).toBeVisible();
  });

  await test.step("a deck moved, then its folder deleted", async () => {
    await page
      .getByRole("listbox", { name: "Deck à déplacer" })
      .selectOption(DECK);
    await page
      .getByRole("combobox", { name: "Dossier de destination" })
      .selectOption(RENAMED);
    await page
      .getByRole("button", { name: "Déplacer la sélection (1)" })
      .click();
    await renamedTab.click();
    await expect(deck).toBeVisible();

    await page
      .getByRole("combobox", { name: "Dossier à gérer" })
      .selectOption(RENAMED);
    await page.getByRole("button", { name: "Supprimer le dossier" }).click();
    const question = page.getByRole("dialog", {
      name: `Supprimer ${RENAMED} ?`,
    });
    await expect(question).toContainText("ils passent dans « Sans dossier »");
    await page.screenshot({
      path: testInfo.outputPath("folder-delete-question.png"),
    });
    await question
      .getByRole("button", { name: "Supprimer", exact: true })
      .click();
    await expect(question).toHaveCount(0);
    await expect(renamedTab).toHaveCount(0);
    await page.getByRole("button", { name: "Sans dossier" }).click();
    await expect(deck).toBeVisible();
  });
});
