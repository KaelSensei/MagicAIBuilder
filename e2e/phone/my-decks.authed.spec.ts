/**
 * Sorting and filtering My Decks on a phone (I-01, the library filter line of
 * 2026-11-20): the controls exist at 360 px, are 44 px high on a touch screen
 * (I-117 requirement 6.1), and find a deck.
 *
 * Every assertion reads only the decks the test seeds, because the account
 * keeps other decks from one run to the next.
 *
 * @module e2e/phone/my-decks.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test, type SeededDecks } from "../fixtures";
import { expectNoHorizontalScroll, openPhonePage } from "./phone-gate";

const TOUCH_TARGET = 44;

/** The seeded decks: a word no other deck's name holds, then their colours. */
const DECKS = [
  {
    name: "Zzfilter Alpha",
    commander: "Talrand, Sky Summoner",
    identity: ["U"],
  },
  { name: "Zzfilter Beta", commander: "Krenko, Mob Boss", identity: ["R"] },
  {
    name: "Zzfilter Gamma",
    commander: "Brago, King Eternal",
    identity: ["W", "U"],
  },
] as const;

/** Seeds {@link DECKS} in that order, so the newest edit is Gamma. */
async function seedDecks(seededDeck: SeededDecks): Promise<void> {
  for (const [index, { name, commander, identity }] of DECKS.entries()) {
    await seededDeck.create({
      name,
      cards: [
        {
          scryfallId: `00000000-0000-4000-8000-00000000070${index}`,
          name: commander,
          category: "commander",
          isCommander: true,
          colorIdentity: identity,
        },
      ],
    });
  }
}

/** The seeded decks' headings, in the order the page lists them. */
function seededNames(page: Page): Locator {
  return page.getByRole("heading", { level: 3, name: /^Zzfilter/ });
}

/** Asserts each control is at least 44 px high and inside the window. */
async function expectTouchTargets(
  page: Page,
  controls: readonly Locator[]
): Promise<void> {
  const viewportWidth = page.viewportSize()?.width ?? 0;
  for (const control of controls) {
    const box = await control.boundingBox();
    const label = String(control);
    expect
      .soft(box?.height, `${label}: height`)
      .toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect
      .soft(
        (box?.x ?? Number.POSITIVE_INFINITY) + (box?.width ?? 0),
        `${label}: right edge`
      )
      .toBeLessThanOrEqual(viewportWidth);
  }
}

test(
  "a phone player sorts My Decks, and finds the sort again after a reload",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    await seedDecks(seededDeck);
    await openPhonePage(page, "/decks");
    await expect(seededNames(page)).toHaveText([
      "Zzfilter Gamma",
      "Zzfilter Beta",
      "Zzfilter Alpha",
    ]);
    const sort = page.getByRole("combobox", { name: "Sort decks" });
    const list = page.getByRole("button", { name: "List", exact: true });
    await expectTouchTargets(page, [
      sort,
      list,
      page.getByRole("button", { name: "Grid", exact: true }),
      page.getByRole("button", { name: "Filter", exact: true }),
    ]);

    await sort.selectOption({ label: "Name (A–Z)" });
    await page.reload();

    await expect(seededNames(page)).toHaveText([
      "Zzfilter Alpha",
      "Zzfilter Beta",
      "Zzfilter Gamma",
    ]);
    await expect(sort).toHaveValue("name:asc");

    await list.click();
    await expect(
      page.getByRole("row").filter({ hasText: "Zzfilter Alpha" })
    ).toBeVisible();
    await expectNoHorizontalScroll(page);
  }
);

test(
  "a phone player filters My Decks by colour identity and bracket, in French",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    await seedDecks(seededDeck);
    await openPhonePage(page, "/fr/decks");
    const filter = page.getByRole("button", { name: /^Filtrer/ });
    await filter.click();
    const blue = page.getByRole("button", { name: "Bleu", exact: true });
    await blue.click();
    await expect(seededNames(page)).toHaveText(["Zzfilter Alpha"]);

    const including = page.getByRole("button", {
      name: "Incluant",
      exact: true,
    });
    // A new deck's target is bracket 3.
    const bracket = page.getByRole("button", { name: "3 Affrontement" });
    await expectTouchTargets(page, [blue, including, bracket]);
    await including.click();
    await bracket.click();
    await expect(seededNames(page)).toHaveText([
      "Zzfilter Gamma",
      "Zzfilter Alpha",
    ]);
    await expect(filter).toHaveText("Filtrer2");
    await expectNoHorizontalScroll(page);

    await bracket.click();
    await page.getByRole("button", { name: "1 Exhibition" }).click();
    await expect(
      page.getByText(/^Aucun deck ne correspond à ces filtres/)
    ).toBeVisible();
    await expect(blue).toBeVisible();
  }
);

test(
  "a phone player filters My Decks by commander and last edit, then takes the filters off, in French",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    await seedDecks(seededDeck);
    await openPhonePage(page, "/fr/decks");
    const filter = page.getByRole("button", { name: /^Filtrer/ });
    await filter.click();
    const commanders = page.getByRole("group", { name: "Commandant" });
    // The account may hold few enough commanders to list them without a field.
    const krenko = commanders.getByRole("button", {
      name: /^Krenko, Mob Boss/,
    });
    const lastWeek = page.getByRole("button", { name: "7 derniers jours" });
    await krenko.click();
    await expect(seededNames(page)).toHaveText(["Zzfilter Beta"]);
    await lastWeek.click();
    await expect(seededNames(page)).toHaveText(["Zzfilter Beta"]);
    await expect(filter).toHaveText("Filtrer2");
    const clear = page.getByRole("button", { name: "Effacer les filtres" });
    await expectTouchTargets(page, [krenko, lastWeek, clear]);
    await expectNoHorizontalScroll(page);

    await clear.click();
    await expect(seededNames(page)).toHaveCount(DECKS.length);

    await krenko.click();
    await page.getByRole("button", { name: "Plus de 6 mois" }).click();
    await expect(seededNames(page)).toHaveCount(0);
    await page.getByRole("button", { name: "Afficher tous mes decks" }).click();
    await expect(seededNames(page)).toHaveCount(DECKS.length);
  }
);

test(
  "the French choice of a new deck's format stays inside the page's margin",
  { tag: "@phone" },
  async ({ page }) => {
    await openPhonePage(page, "/fr/decks");
    const main = page.getByRole("main");
    const format = await main
      .getByLabel("Format du nouveau deck")
      .boundingBox();
    const title = await main.getByRole("heading", { level: 1 }).boundingBox();

    // The title starts at the page's margin, which is the same on the right.
    const margin = title?.x ?? 0;
    expect((format?.x ?? 0) + (format?.width ?? 0)).toBeLessThanOrEqual(
      (page.viewportSize()?.width ?? 0) - margin
    );
    expect(format?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
);
