/**
 * The info buttons of a deck's statistics (I-64 slice 4) in the built app: opened by the keyboard
 * and by a finger, closed with the focus back on the button, inside the window, and leading to the
 * glossary. The unit tests hold every statistic to its button; this spec proves what only a browser
 * shows: the panel is drawn over the page, moves nothing and is cut by no scrolling column.
 *
 * It takes pictures at 1280 and 390 px, in English and French.
 *
 * @module e2e/help-tips
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  showDeckAs,
  showPhoneStatistics,
  suppressOnboarding,
  type DeckSeed,
} from "./helpers";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const DESKTOP = { width: 1280, height: 800 } as const;
const TOUCH_TARGET = 44;

const DECK: DeckSeed = {
  name: "Info Buttons",
  cards: [
    {
      scryfallId: "00000000-0000-4000-8000-000000006401",
      name: "Tip Elves",
      manaCost: "{G}",
      cmc: 1,
      typeLine: "Creature — Elf Druid",
      colorIdentity: ["G"],
      category: "ramp",
      price: 1.25,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000006402",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      colorIdentity: ["G"],
      category: "land",
      quantity: 30,
    },
  ],
};

const READERS = [
  {
    locale: "en",
    prefix: "",
    back: "Back to my decks",
    curve: "About Mana Curve",
    price: "About Deck Price",
    panel: "Mana curve",
    pricePanel: "Deck price",
    says: "How many cards your deck has at each mana value.",
    link: /^See it in the glossary/,
    actions: "Actions for Tip Elves",
    why: "Why Tip Elves is in the deck",
    role: "Its assigned role in this deck is Ramp.",
  },
  {
    locale: "fr",
    prefix: "/fr",
    back: "Retour à mes decks",
    curve: "À propos de Courbe de mana",
    price: "À propos de Prix du deck",
    panel: "Courbe de mana",
    pricePanel: "Prix du deck",
    says: "Le nombre de cartes de votre deck pour chaque valeur de mana.",
    link: /^Voir dans le glossaire/,
    actions: "Actions pour Tip Elves",
    why: "Pourquoi Tip Elves est dans le deck",
    role: "Son rôle attribué dans ce deck est",
  },
] as const;

type Reader = (typeof READERS)[number];

async function openDeck(
  page: Page,
  { prefix, back }: Reader,
  deckId: string
): Promise<void> {
  await suppressOnboarding(page);
  await page.goto(`${prefix}/builder/${deckId}`);
  await expect(page.getByRole("link", { name: back })).toBeVisible();
}

/** The panel is whole inside the window, whatever column its button is in. */
async function expectInsideWindow(page: Page, panel: Locator): Promise<void> {
  const box = await panel.boundingBox();
  const view = page.viewportSize();
  if (box === null || view === null) throw new Error("The panel has no box");
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.y).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(view.width);
  expect(box.y + box.height).toBeLessThanOrEqual(view.height);
}

for (const reader of READERS) {
  test.describe(`info buttons with a keyboard, ${reader.locale}`, () => {
    test.use({ viewport: DESKTOP });

    test("open on Enter, close on Escape with the focus back, and lead to the glossary", async ({
      page,
      seededDeck,
    }, testInfo) => {
      await openDeck(page, reader, await seededDeck.create(DECK));
      const tip = page.getByRole("button", { name: reader.curve });
      const panel = page.getByRole("note", { name: reader.panel });

      await tip.hover();
      await tip.focus();
      await expect(panel).toBeHidden();
      const before = await tip.boundingBox();

      await page.keyboard.press("Enter");
      await expect(panel).toContainText(reader.says);
      await expect(tip).toHaveAttribute("aria-expanded", "true");
      expect(await tip.boundingBox()).toEqual(before);
      await expectInsideWindow(page, panel);
      await page.screenshot({
        path: testInfo.outputPath(`help-tip-1280-${reader.locale}.png`),
      });

      await page.keyboard.press("Tab");
      const link = panel.getByRole("link", { name: reader.link });
      await expect(link).toBeFocused();
      await page.keyboard.press("Escape");
      await expect(panel).toBeHidden();
      await expect(tip).toBeFocused();

      await page.keyboard.press("Space");
      const opened = page.context().waitForEvent("page");
      await link.click();
      const glossary = await opened;
      await expect(glossary).toHaveURL(
        new RegExp(`${reader.prefix}/help/glossary#mana-curve$`)
      );
      await expect(
        glossary.getByRole("heading", { level: 2, name: reader.panel })
      ).toBeInViewport();
      await glossary.close();
    });
  });

  test.describe(`info buttons under a finger, ${reader.locale}`, () => {
    test.use({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });

    test("open on a tap, inside the window, and close on a tap elsewhere", async ({
      page,
      seededDeck,
    }, testInfo) => {
      await openDeck(page, reader, await seededDeck.create(DECK));
      await showPhoneStatistics(page, reader.locale);
      const curve = page.getByRole("button", { name: reader.curve });
      const panel = page.getByRole("note", { name: reader.panel });

      const target = await curve.boundingBox();
      expect(target?.width).toBeGreaterThanOrEqual(TOUCH_TARGET);
      expect(target?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
      await curve.tap();
      await expect(panel).toContainText(reader.says);
      await expectInsideWindow(page, panel);
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`help-tip-390-${reader.locale}.png`),
      });

      // Another button closes this panel and opens its own.
      const pricePanel = page.getByRole("note", { name: reader.pricePanel });
      await page.getByRole("button", { name: reader.price }).tap();
      await expect(panel).toBeHidden();
      await expect(pricePanel).toBeVisible();
      await expectInsideWindow(page, pricePanel);

      await page.setViewportSize({ width: 360, height: 780 });
      await expectNoHorizontalScroll(page);
      await page.keyboard.press("Escape");
      await expect(pricePanel).toBeHidden();
    });

    test("say why a card is in the deck, on its row", async ({
      page,
      seededDeck,
    }, testInfo) => {
      await openDeck(page, reader, await seededDeck.create(DECK));
      await showDeckAs(page, "list", reader.locale);
      const toggle = page.getByRole("button", {
        name: reader.actions,
        exact: true,
      });
      await toggle.tap();
      const why = page.getByRole("button", { name: reader.why });

      await why.tap();
      const note = page.getByRole("note").filter({ hasText: reader.role });
      await expect(note).toBeVisible();
      await expectInsideWindow(page, note);
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`help-tip-row-390-${reader.locale}.png`),
      });

      await why.tap();
      await expect(note).toBeHidden();
      await expect(toggle).toHaveAttribute("aria-expanded", "true");
    });
  });
}
