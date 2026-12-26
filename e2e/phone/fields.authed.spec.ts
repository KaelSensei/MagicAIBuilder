/**
 * The fields a player reaches only by a press: the builder's search and its
 * filters, quick add, the deck's display sheet, the import dialog and the
 * collection's. The phone gate checks the fields a page shows as it opens.
 *
 * In French, at 360 px: an iPhone keeps the page still when a field takes the
 * focus (I-117 requirement 6.4), and no field makes the page scroll sideways.
 *
 * @module e2e/phone/fields.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import { openDeckDisplaySheet, suppressOnboarding } from "../helpers";
import { expectFieldsKeepThePageStill } from "./phone-controls";
import { expectNoHorizontalScroll } from "./phone-gate";
import { LONG_NAMES_DECK } from "./phone-seeds";

/** Opens a deck in the French builder, without the first-run start panel. */
async function openFrenchBuilder(page: Page, deckId: string): Promise<void> {
  await suppressOnboarding(page);
  await page.goto(`/fr/builder/${deckId}`);
}

/** Asserts `field` is on screen, then checks every field the page shows. */
async function expectQuietFields(page: Page, field: Locator): Promise<void> {
  await expect(field).toBeVisible();
  await expectFieldsKeepThePageStill(page);
  await expectNoHorizontalScroll(page);
}

test(
  "the builder's fields keep a phone's page still",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create(LONG_NAMES_DECK);
    await openFrenchBuilder(page, deckId);
    const toolbar = page.getByRole("group", { name: "Barre du deck" });

    await test.step("the search and every filter", async () => {
      await toolbar.getByRole("button", { name: "Recherche" }).tap();
      await page.getByRole("button", { name: "Afficher les filtres" }).tap();
      await expect(page.getByTestId("search-input")).toBeInViewport();
      await expectQuietFields(page, page.getByPlaceholder("ex. Elfe, Dragon"));
    });

    await test.step("quick add", async () => {
      await toolbar.getByRole("button", { name: "Ajout rapide" }).tap();
      await expectQuietFields(
        page,
        page.getByRole("combobox", { name: "Ajout rapide" })
      );
      await page.keyboard.press("Escape");
    });

    await test.step("the deck's display sheet, with its search", async () => {
      await toolbar.getByRole("button", { name: "Deck" }).tap();
      const sheet = await openDeckDisplaySheet(page, "fr");
      await sheet.getByRole("button", { name: "Trouver une carte" }).tap();
      await expectQuietFields(
        page,
        page.getByRole("searchbox", { name: "Nom, type ou texte de règles" })
      );
    });
  }
);

test(
  "the fields of the import and collection dialogs keep a phone's page still",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create(LONG_NAMES_DECK);
    // From the builder, the import fills the open deck and creates none.
    await openFrenchBuilder(page, deckId);
    // The header draws its deck buttons anew once the deck has loaded.
    await expect(
      page.getByRole("group", { name: "Barre du deck" })
    ).toBeVisible();
    const header = page.getByRole("banner");
    // Located by structure, as the gate does: the menu holds the import.
    await header
      .locator("button[aria-controls]:not([aria-haspopup]):visible")
      .tap();
    await header
      .getByRole("button", { name: "Importer" })
      .filter({ visible: true })
      .tap();
    const importDialog = page.getByRole("dialog", {
      name: "Importer une liste de deck",
    });
    await expectQuietFields(page, importDialog.getByRole("textbox").first());

    await page.goto("/fr/collection");
    await page
      .getByRole("main")
      .getByRole("button", { name: /^Ajouter/ })
      .first()
      .tap();
    await expectQuietFields(
      page,
      page
        .getByRole("dialog")
        .getByRole("textbox", { name: "Rechercher une carte…" })
    );
  }
);
