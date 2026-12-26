/**
 * The builder's toolbar on a phone (I-37 slice 7): Search, Quick add, Layout,
 * Undo and More under the thumb, the deck one press away from every panel, and
 * nothing of it on a tablet, which keeps its two panels.
 *
 * The bar and the sheet are measured: jsdom applies no CSS, so the unit tests
 * only see the classes. Quick add's card search is answered here.
 *
 * @module e2e/phone/builder-toolbar.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  fixtureCards,
  openDeckDisplaySheet,
  openDeckInListView,
  openMoreSheet,
  showPhoneStatistics,
  type DeckSeed,
} from "../helpers";
import { expectNoHorizontalScroll } from "./phone-gate";

const TOUCH_TARGET = 44;
const PHONES = [
  { width: 360, height: 740 },
  { width: 390, height: 844 },
] as const;

const DECK: DeckSeed = { name: "Phone Toolbar", cards: fixtureCards(30) };

const CARD = {
  id: "00000000-0000-4000-8000-000000000951",
  name: "Zztoolbar Ring",
  mana_cost: "{1}",
  cmc: 1,
  type_line: "Artifact",
  oracle_text: "",
  color_identity: [],
  prices: { usd: "1.50", usd_foil: null, eur: null },
};

/** Answers a search for the card's first word with the card, any other with none. */
async function answerCardSearch(page: Page): Promise<void> {
  await page.route("**/api/cache/search**", async (route) => {
    const query = new URL(route.request().url()).searchParams.get("query");
    const data = query?.startsWith("name:/Zztoolbar/") ? [CARD] : [];
    await route.fulfill({
      json: {
        hit: true,
        data: {
          object: "list",
          total_cards: data.length,
          has_more: false,
          data,
        },
      },
    });
  });
}

/** Asserts each control is a target for a thumb, whole inside the screen, its words not cut. */
async function expectThumbTargets(
  page: Page,
  controls: Locator
): Promise<void> {
  const screen = page.viewportSize();
  for (const control of await controls.filter({ visible: true }).all()) {
    const name = await control.innerText();
    const box = await control.boundingBox();
    expect.soft(box?.height, name).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect.soft(box?.width, name).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect.soft(box?.x, name).toBeGreaterThanOrEqual(0);
    expect
      .soft((box?.x ?? 0) + (box?.width ?? Infinity), name)
      .toBeLessThanOrEqual(screen?.width ?? 0);
    expect
      .soft((box?.y ?? 0) + (box?.height ?? Infinity), name)
      .toBeLessThanOrEqual(screen?.height ?? 0);
    expect
      .soft(
        await control.evaluate((it) => it.scrollWidth - it.clientWidth),
        `${name}: cut`
      )
      .toBeLessThanOrEqual(0);
  }
}

test(
  "a phone player edits, lays out, reads and shares a deck from the toolbar, in French",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    await answerCardSearch(page);
    const deckId = await seededDeck.create(DECK);
    await page.setViewportSize(PHONES[0]);
    await openDeckInListView(page, deckId);
    await page.goto("/fr/decks");
    await page.goto(`/fr/builder/${deckId}`);
    const toolbar = page.getByRole("group", { name: "Barre du deck" });
    const press = (name: string) =>
      toolbar.getByRole("button", { name, exact: true }).tap();
    const inDeck = (name: string) =>
      page.getByRole("button", { name: `Retirer ${name}`, exact: true });
    const mainTab = page.getByRole("button", { name: /^Principal \(/ });
    await expect(inDeck("Fixture Card 0")).toBeVisible();

    await test.step("nothing to undo yet, and the button says so", async () => {
      const undo = toolbar.getByRole("button", { name: "Annuler" });
      await expect(undo).toHaveAttribute("aria-disabled", "true");
      await expect(undo).toHaveAccessibleDescription("Rien à annuler");
    });

    await test.step("a card added from Quick add is undone in one press", async () => {
      await press("Ajout rapide");
      const palette = page.getByRole("dialog", { name: "Ajout rapide" });
      await palette
        .getByRole("combobox", { name: "Ajout rapide" })
        .fill("Zztoolbar");
      await palette.getByRole("option", { name: /Zztoolbar Ring/ }).tap();
      await expect(palette.getByRole("status")).toContainText(CARD.name);
      await page.keyboard.press("Escape");
      await expect(palette).toHaveCount(0);
      await expect(inDeck(CARD.name)).toBeAttached();

      await press("Annuler");
      await expect(page.getByText("↩ Annulation effectuée")).toBeVisible();
      await expect(inDeck(CARD.name)).toHaveCount(0);
      // The message leaves the toolbar free.
      const bar = await toolbar.boundingBox();
      await expect
        .poll(async () => {
          const message = await page
            .getByText("↩ Annulation effectuée")
            .locator("..")
            .boundingBox();
          return (message?.y ?? 0) + (message?.height ?? Infinity);
        })
        .toBeLessThanOrEqual(bar?.y ?? 0);
    });

    await test.step("Layout changes the view, and takes the focus back", async () => {
      const sheet = await openDeckDisplaySheet(page, "fr");
      await sheet.getByRole("button", { name: "Vue grille" }).tap();
      await sheet.getByRole("button", { name: "Fermer" }).tap();
      await expect(sheet).toHaveCount(0);
      await expect(
        toolbar.getByRole("button", { name: "Affichage" })
      ).toBeFocused();
      await expect(
        page.getByRole("img", { name: /Fixture Card/ }).first()
      ).toBeVisible();
      await (
        await openDeckDisplaySheet(page, "fr")
      )
        .getByRole("button", { name: "Vue liste" })
        .tap();
      await page.keyboard.press("Escape");
    });

    await test.step("the statistics open from More, and Deck leads back", async () => {
      await showPhoneStatistics(page, "fr");
      const stats = page.getByRole("region", { name: "Statistiques" });
      await expect(stats).toBeFocused();
      await expect(mainTab).toBeHidden();
      await expect(toolbar.getByRole("status")).toHaveText(
        "Statistiques affichées"
      );
      await press("Deck");
      await expect(mainTab).toBeInViewport();
      await expect(stats).toBeHidden();
    });

    await test.step("the search opens and closes the same way", async () => {
      await press("Recherche");
      await expect(
        toolbar.getByRole("button", { name: "Recherche" })
      ).toHaveAttribute("aria-pressed", "true");
      await expect(page.getByTestId("search-input")).toBeInViewport();
      await expect(mainTab).toBeHidden();
      await press("Deck");
      await expect(mainTab).toBeInViewport();
    });

    await test.step("the deck is shared from More", async () => {
      const sheet = await openMoreSheet(page, "fr");
      await sheet.getByRole("button", { name: "Partager" }).tap();
      await expect(sheet).toHaveCount(0);
      const share = page.getByRole("dialog", { name: "Partager le deck" });
      await share.getByRole("switch", { name: "Activer le partage" }).tap();
      await expect(
        share.getByRole("textbox", { name: "Lien de partage" })
      ).toHaveValue(/\/share\//);
      await page.screenshot({ path: testInfo.outputPath("share.png") });
      await share.getByRole("button", { name: "Fermer" }).tap();
    });

    await test.step("closed, the sheets leave the browser's Back to the page before", async () => {
      const sheet = await openMoreSheet(page, "fr");
      await page.keyboard.press("Escape");
      await expect(sheet).toHaveCount(0);
      await expect(
        toolbar.getByRole("button", { name: "Plus", exact: true })
      ).toBeFocused();
      await page.goBack();
      await expect(page).toHaveURL(/\/fr\/decks$/);
    });
  }
);

test(
  "the toolbar and its More sheet fit a phone, in both languages",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    // A second deck, so that there is one to compare with.
    await seededDeck.create({ name: "Phone Toolbar Other" });
    await openDeckInListView(page, deckId);

    // English first: once a player has chosen French, "/builder" leads to "/fr".
    for (const locale of ["en", "fr"] as const) {
      const words =
        locale === "fr"
          ? { bar: "Barre du deck", more: "Plus", sheet: "Plus d’actions" }
          : { bar: "Deck toolbar", more: "More", sheet: "More actions" };
      // Opened by its address, the builder loads every deck of the player.
      await page.goto(`${locale === "fr" ? "/fr" : ""}/builder/${deckId}`);
      const toolbar = page.getByRole("group", { name: words.bar });
      for (const phone of PHONES) {
        const shot = (name: string) =>
          testInfo.outputPath(`${locale}-${phone.width}-${name}.png`);
        await page.setViewportSize(phone);
        await expect(toolbar.getByRole("button")).toHaveCount(5);
        await expectThumbTargets(page, toolbar.getByRole("button"));
        await expectNoHorizontalScroll(page);
        await page.screenshot({ path: shot("toolbar") });

        await toolbar
          .getByRole("button", { name: words.more, exact: true })
          .tap();
        const sheet = page.getByRole("dialog", { name: words.sheet });
        await expect(sheet).toBeInViewport({ ratio: 1 });
        await expect(
          sheet.getByRole("button", { name: /^(Comparer|Compare)$/ })
        ).toBeVisible();
        await expectThumbTargets(page, sheet.getByRole("button"));
        await page.screenshot({ path: shot("more") });
        await page.keyboard.press("Escape");
        await expect(sheet).toHaveCount(0);

        if (locale === "en") continue;
        await toolbar.getByRole("button", { name: "Recherche" }).tap();
        await expect(page.getByTestId("search-input")).toBeInViewport();
        await page.screenshot({ path: shot("search") });
        await toolbar.getByRole("button", { name: "Deck" }).tap();
        await showPhoneStatistics(page, "fr");
        await expectNoHorizontalScroll(page);
        await page.screenshot({ path: shot("statistics") });
        await toolbar.getByRole("button", { name: "Deck" }).tap();
      }
    }
  }
);

test(
  "a phone player compares the open deck with another, from More",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    const otherId = await seededDeck.create({
      name: "Phone Toolbar Compared",
      cards: fixtureCards(2),
    });
    await page.setViewportSize(PHONES[0]);
    await openDeckInListView(page, deckId);

    const more = await openMoreSheet(page);
    await more.getByRole("button", { name: "Compare" }).tap();
    const sheet = page.getByRole("dialog", { name: "Compare" });
    await expect(sheet.getByLabel("First deck")).toHaveValue(deckId);
    await sheet.getByLabel("Second deck").selectOption(otherId);
    await sheet.getByRole("button", { name: "Compare decks" }).tap();

    await expect(sheet.getByText("2 shared cards")).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: testInfo.outputPath("compare.png") });
  }
);

test(
  "a tablet keeps its two panels, without the phone's toolbar",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await page.setViewportSize({ width: 768, height: 1024 });
    await openDeckInListView(page, deckId);
    await page.goto(`/fr/builder/${deckId}`);

    const pairs = page.getByRole("group", { name: "Panneaux affichés" });
    await expect(pairs).toBeInViewport();
    await expect(
      page.getByRole("group", { name: "Barre du deck" })
    ).toHaveCount(0);
    await page.screenshot({ path: testInfo.outputPath("fr-768-search.png") });
    await page.getByRole("button", { name: "Plus d’actions" }).tap();
    await expect(
      page
        .getByRole("region", { name: "Plus d’actions" })
        .getByRole("button", { name: "Ajout rapide" })
    ).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath("fr-768-more.png") });
    await page.keyboard.press("Escape");
    await pairs.getByRole("button", { name: "Deck et stats" }).tap();
    await page.screenshot({
      path: testInfo.outputPath("fr-768-statistics.png"),
    });
  }
);
