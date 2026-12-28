/**
 * The deck charts without relying on colour, on small text or on a pointer
 * (I-49 slices 8 and 9), on the page a visitor opens from a share link.
 *
 * The journeys: both charts swapped for tables by keyboard, on a phone in
 * French; every chart mark still there under forced colours (requirement 6.2);
 * the curve growing with a doubled text size, at 320 px, with nothing cut off
 * (requirements 5.3 and 5.5).
 *
 * @module e2e/readable-charts
 */
import { expect, test } from "./fixtures";
import {
  shareDeckThroughApi,
  suppressOnboarding,
  type DeckCardSeed,
  type DeckSeed,
} from "./helpers";

/** One card of the deck, its id derived from its place in the list. */
function card(
  place: number,
  seed: Omit<DeckCardSeed, "scryfallId">
): DeckCardSeed {
  return {
    scryfallId: `00000000-0000-4000-8000-0000000049${String(place).padStart(2, "0")}`,
    ...seed,
  };
}

/** Blue and green, permanents and spells: 2 permanents and 1 spell at 2, 1 permanent at 7. */
const SIMIC_DECK: DeckSeed = {
  name: "Readable Charts Journey",
  cards: [
    card(1, {
      name: "Coiling Oracle",
      manaCost: "{G}{U}",
      cmc: 2,
      typeLine: "Creature — Snake Elf Druid",
      colorIdentity: ["G", "U"],
      category: "creature",
    }),
    card(2, {
      name: "Sylvan Caryatid",
      manaCost: "{1}{G}",
      cmc: 2,
      typeLine: "Creature — Plant",
      colorIdentity: ["G"],
      category: "creature",
    }),
    card(3, {
      name: "Counterspell",
      manaCost: "{U}{U}",
      cmc: 2,
      typeLine: "Instant",
      colorIdentity: ["U"],
      category: "removal",
    }),
    card(4, {
      name: "Avenger of Zendikar",
      manaCost: "{5}{G}{G}",
      cmc: 7,
      typeLine: "Creature — Elemental",
      colorIdentity: ["G"],
      category: "creature",
    }),
  ],
};

test.describe("Deck charts everyone can read", () => {
  test("a visitor swaps both charts for tables by keyboard, on a phone in French", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const token = await shareDeckThroughApi(
      request,
      await seededDeck.create(SIMIC_DECK)
    );
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(`/fr/share/${token}`);
    const curve = page.getByRole("button", {
      name: "Afficher en tableau Courbe de mana",
    });
    await expect(curve).toBeVisible();
    await page.waitForLoadState("networkidle");
    await curve.scrollIntoViewIfNeeded();
    await testInfo.attach("charts", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });

    await curve.press("Enter");
    await page
      .getByRole("button", {
        name: "Afficher en tableau Répartition des couleurs",
      })
      .press("Enter");

    await expect(
      page
        .getByRole("table", { name: "Courbe de mana" })
        .getByRole("row", { name: "2 2 1 3", exact: true })
    ).toBeVisible();
    // One blue symbol on Coiling Oracle and two on Counterspell (B2-41).
    await expect(
      page
        .getByRole("table", { name: "Répartition des couleurs" })
        .getByRole("row", { name: "Bleu 3", exact: true })
    ).toBeVisible();
    await testInfo.attach("tables", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });

    await page
      .getByRole("button", { name: "Afficher en graphique Courbe de mana" })
      .press("Enter");
    await expect(
      page.getByRole("button", {
        name: "Valeur de mana 2 : 2 permanents, 1 sort",
      })
    ).toBeVisible();
  });

  test("every chart mark keeps an outline under forced colours", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const token = await shareDeckThroughApi(
      request,
      await seededDeck.create(SIMIC_DECK)
    );
    await suppressOnboarding(page);
    await page.emulateMedia({ forcedColors: "active" });
    await page.goto(`/share/${token}`);
    // The bars grow from nothing: the last one to start is there first.
    await expect(
      page.getByRole("button", { name: /^Mana value 7/ }).getByText("1")
    ).toBeVisible();
    await page.waitForLoadState("networkidle");

    const drawn = await page.locator(".chart-mark").evaluateAll((marks) =>
      marks.map((mark) => {
        const { borderTopColor, borderTopWidth } = getComputedStyle(mark);
        const { width, height } = mark.getBoundingClientRect();
        const canvas = getComputedStyle(document.body).backgroundColor;
        return {
          outlined: borderTopWidth === "1px" && borderTopColor !== canvas,
          hasBox: width > 0 && height > 0,
        };
      })
    );
    // 2 colours, each a segment and a row; the curve's 2 legend swatches and
    // its 3 bar parts: permanents and spells at 2, permanents at 7.
    expect(drawn).toHaveLength(9);
    expect(
      drawn.filter(({ outlined, hasBox }) => !outlined || !hasBox)
    ).toEqual([]);
    await testInfo.attach("forced colours", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });
  });

  test("the curve grows with a doubled text size at 320 px, and nothing is cut off", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const token = await shareDeckThroughApi(
      request,
      await seededDeck.create(SIMIC_DECK)
    );
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto(`/share/${token}`);
    const bar = page.getByRole("button", { name: /^Mana value 2:/ });
    await expect(bar).toBeVisible();
    const heightOf = async () => (await bar.boundingBox())?.height ?? 0;
    // A chart's panel: the innermost box that holds its title and the button that swaps its view.
    const cutOff = (title: string) =>
      page
        .locator("div")
        .filter({ has: page.getByRole("heading", { name: title }) })
        .filter({
          has: page.getByRole("button", {
            name: new RegExp(`^Show as .* ${title}$`),
          }),
        })
        .last()
        .evaluate((panel) => panel.scrollWidth - panel.clientWidth);
    const height = await heightOf();

    // Not `addStyleTag`: it rejects when the page's policy blocks any script meanwhile.
    await page.evaluate(() => {
      document.documentElement.style.fontSize = "200%";
    });

    await expect.poll(heightOf).toBeCloseTo(height * 2, 0);
    expect(await cutOff("Mana Curve")).toBe(0);
    expect(await cutOff("Color Distribution")).toBe(0);
    await testInfo.attach("doubled text", {
      body: await page.screenshot({ fullPage: true }),
      contentType: "image/png",
    });

    await page
      .getByRole("button", { name: "Show as table Mana Curve" })
      .press("Enter");
    await expect(page.getByRole("table", { name: "Mana Curve" })).toBeVisible();
    expect(await cutOff("Mana Curve")).toBe(0);
  });
});
