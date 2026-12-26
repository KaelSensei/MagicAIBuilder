/**
 * The builder's list view on a phone: every row shows its card's name, with
 * the quantity and the price beside it, and its actions open from one button
 * (I-117 requirements 1.3 and 6.1).
 *
 * Signed in, because only a signed-in player has every action of a row, the
 * "More actions" menu included. The boxes are measured: a name cut to one
 * letter still counts as visible.
 *
 * It counts the cards a player sees on opening the deck, and checks the sheet
 * that holds the deck's display controls: a player filters the deck, or selects
 * several cards of it, from there. A figure pressed in the Stats opens the Deck
 * on its cards.
 *
 * It also checks the end of the three zones, as a list and as a grid: the last
 * card stops above the toolbar.
 *
 * @module e2e/phone/builder-list.authed
 */
import type { Locator, Page } from "@playwright/test";
import { expect, test } from "../fixtures";
import {
  openDeckDisplaySheet,
  openDeckInListView,
  showDeckAs,
  showPhoneStatistics,
  type DeckCardSeed,
  type DeckSeed,
} from "../helpers";
import { expectNoHorizontalScroll } from "./phone-gate";

const TOUCH_TARGET = 44;

/** The smallest common Android width, and the iPhone's. */
const PHONE_WIDTHS = [360, 390] as const;

/** Room for "Swords to" or "Planeswalker": any one word of an ordinary name. */
const LEGIBLE_NAME_WIDTH = 100;

/** A split card's full name, longer than two lines of a row. */
const SPLIT_CARD = "Fable of the Mirror-Breaker // Reflection of Kiki-Jiki";

/** One long word, a split card, a three-digit price, no price, a stepper. */
const ROWS: readonly DeckCardSeed[] = [
  {
    scryfallId: "00000000-0000-4000-8000-000000000801",
    name: "Asmoranomardicadaistinaculdacar",
    typeLine: "Legendary Creature — Human Wizard",
    category: "creature",
    price: 0.29,
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000802",
    name: SPLIT_CARD,
    cmc: 3,
    category: "enchantment",
    price: 9.66,
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000803",
    name: "Swords to Plowshares",
    cmc: 1,
    category: "removal",
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000804",
    name: "Gaea's Cradle",
    typeLine: "Legendary Land",
    category: "land",
    price: 812.34,
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000805",
    name: "Snow-Covered Mountain",
    typeLine: "Basic Snow Land — Mountain",
    category: "land",
    quantity: 28,
    price: 0.5,
  },
];

/** {@link ROWS} in the main deck, and one card in each other zone. */
const DECK: DeckSeed = {
  name: "Phone List Names",
  cards: [
    ...ROWS,
    {
      scryfallId: "00000000-0000-4000-8000-000000000806",
      name: "Avenger of Zendikar",
      zone: "sideboard",
      cmc: 7,
      price: 123.45,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000807",
      name: "Rishkar, Peema Renegade",
      zone: "maybeboard",
      cmc: 3,
    },
  ],
};

/** The words the check looks for, by the prefix of the locale's addresses. */
const WORDS = {
  "": {
    remove: (name: string) => `Remove ${name}`,
    actions: (name: string) => `Actions for ${name}`,
    selectAll: "Select all",
    zones: {
      main: /^Main \(/,
      sideboard: /^Sideboard \(/,
      considering: /^Considering \(/,
    },
  },
  "/fr": {
    remove: (name: string) => `Retirer ${name}`,
    actions: (name: string) => `Actions pour ${name}`,
    selectAll: "Tout sélectionner",
    zones: {
      main: /^Principal \(/,
      sideboard: /^Réserve \(/,
      considering: /^À considérer \(/,
    },
  },
} as const;

type LocalePrefix = keyof typeof WORDS;
const LOCALE_PREFIXES: readonly LocalePrefix[] = ["", "/fr"];

/** A card's row: the element that holds its remove button. */
function rowOf(page: Page, prefix: LocalePrefix, name: string): Locator {
  return page
    .getByRole("button", { name: WORDS[prefix].remove(name), exact: true })
    .locator("xpath=..");
}

/** The line of the list that holds a main deck row and its category button. */
function lineOf(row: Locator): Locator {
  return row.locator("xpath=../..");
}

/** Asserts a card's name can be read, whole unless it is {@link SPLIT_CARD}. */
async function expectLegibleName(row: Locator, name: string): Promise<void> {
  const text = row.getByText(name, { exact: true });
  await text.scrollIntoViewIfNeeded();
  const seen = await text.evaluate((node) => ({
    width: node.getBoundingClientRect().width,
    right: node.getBoundingClientRect().right,
    cut:
      node.scrollWidth > node.clientWidth ||
      node.scrollHeight > node.clientHeight + 1,
  }));
  expect(seen.width, `the width of "${name}"`).toBeGreaterThanOrEqual(
    LEGIBLE_NAME_WIDTH
  );
  expect(seen.right, `the right edge of "${name}"`).toBeLessThanOrEqual(
    row.page().viewportSize()?.width ?? 0
  );
  // The split card's name is longer than two lines at 360 px, and may be cut.
  expect(seen.cut && name !== SPLIT_CARD, `"${name}" is cut`).toBe(false);
}

/** Asserts every control shown under `scope` is 44 px and inside the window. */
async function expectTouchTargets(scope: Locator): Promise<void> {
  const viewportWidth = scope.page().viewportSize()?.width ?? 0;
  const controls = await scope
    .locator("button, summary")
    .filter({ visible: true })
    .all();
  expect(controls.length).toBeGreaterThan(0);
  for (const control of controls) {
    const label = await control.getAttribute("aria-label");
    const box = await control.boundingBox();
    const width = box?.width ?? 0;
    const left = box?.x ?? Number.NEGATIVE_INFINITY;
    expect.soft(width, `${label}: width`).toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect
      .soft(box?.height, `${label}: height`)
      .toBeGreaterThanOrEqual(TOUCH_TARGET);
    expect.soft(left, `${label}: left edge`).toBeGreaterThanOrEqual(0);
    expect
      .soft(left + width, `${label}: right edge`)
      .toBeLessThanOrEqual(viewportWidth);
  }
}

/** Waits for a row to stop growing: its actions open with an animation. */
async function waitUntilAtRest(row: Locator): Promise<void> {
  await expect(async () => {
    const before = await row.boundingBox();
    await row.page().waitForTimeout(100);
    expect(await row.boundingBox()).toEqual(before);
  }).toPass();
}

for (const prefix of LOCALE_PREFIXES) {
  test(
    `each row of ${prefix}/builder/[id]'s list names its card on a phone`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(DECK);
      // The browser remembers the list view, so the other locale opens on it.
      await openDeckInListView(page, deckId);
      await page.goto(`${prefix}/builder/${deckId}`);
      const words = WORDS[prefix];

      for (const width of PHONE_WIDTHS) {
        await page.setViewportSize({ width, height: 844 });
        for (const { name, quantity = 1, price } of ROWS) {
          const row = rowOf(page, prefix, name);
          await expectLegibleName(row, name);
          // The list ends above the toolbar: showing the name can leave the
          // price, on the line below it, past that end.
          await row.scrollIntoViewIfNeeded();
          await expect(
            row.getByText(String(quantity), { exact: true }).first()
          ).toBeInViewport();
          if (price !== undefined) {
            await expect(row.getByText("USD")).toBeInViewport({ ratio: 0.95 });
          }
          await expectTouchTargets(lineOf(row));
        }
        await expectNoHorizontalScroll(page);
        await page.screenshot({
          path: testInfo.outputPath(`builder-list-${width}.png`),
        });
      }

      await page.getByRole("button", { name: words.zones.sideboard }).click();
      const sideboardRow = rowOf(page, prefix, "Avenger of Zendikar");
      await expectLegibleName(sideboardRow, "Avenger of Zendikar");
      await expect(sideboardRow.getByText("USD")).toBeInViewport();
      await expectTouchTargets(sideboardRow);
      const selectAll = page.getByRole("button", { name: words.selectAll });
      await expectTouchTargets(selectAll.locator("xpath=.."));
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath("builder-list-sideboard.png"),
      });

      await page.getByRole("button", { name: words.zones.considering }).click();
      await expectLegibleName(
        rowOf(page, prefix, "Rishkar, Peema Renegade"),
        "Rishkar, Peema Renegade"
      );
      await expectNoHorizontalScroll(page);
    }
  );

  test(
    `the actions of a row of ${prefix}/builder/[id]'s list open under a thumb`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(DECK);
      await openDeckInListView(page, deckId);
      await page.goto(`${prefix}/builder/${deckId}`);
      const words = WORDS[prefix];

      for (const name of [
        "Asmoranomardicadaistinaculdacar",
        "Snow-Covered Mountain",
      ]) {
        const row = rowOf(page, prefix, name);
        const toggle = row.getByRole("button", {
          name: words.actions(name),
          exact: true,
        });
        await expect(toggle).toHaveAttribute("aria-expanded", "false");
        const closed = await row.getByRole("button").count();
        await toggle.click();
        await expect(toggle).toHaveAttribute("aria-expanded", "true");

        // Why it is in the deck, note, printing, more, and the two moves.
        await expect
          .poll(() => row.getByRole("button").count())
          .toBeGreaterThanOrEqual(closed + 6);
        await waitUntilAtRest(row);
        await expectTouchTargets(lineOf(row));
        await page.screenshot({
          path: testInfo.outputPath(`builder-list-open-${name.length}.png`),
        });
      }
      await expectNoHorizontalScroll(page);
    }
  );
}

/** The rows {@link LONG_DECK} holds in each zone. */
const ROWS_PER_ZONE = 8;

/** Enough cards in each zone to fill more than a phone's screen. */
const LONG_DECK: DeckSeed = {
  name: "Phone Last Row",
  cards: (["main", "sideboard", "maybeboard"] as const).flatMap((zone, group) =>
    Array.from({ length: ROWS_PER_ZONE }, (_, index) => ({
      scryfallId: `00000000-0000-4000-8000-0000000008${group + 1}${index}`,
      name: `Last Row ${zone} ${index}`,
      zone,
    }))
  ),
};

/**
 * Scrolls the open zone to its end.
 *
 * @param lastCard - the row or the tile of the zone's last card
 * @returns the controls of that card, by name, that end under the bar
 */
async function hiddenAtTheEnd(lastCard: Locator): Promise<readonly string[]> {
  // The bar on screen: a phone's toolbar, or a tablet's pairs.
  const bar = lastCard.page().getByRole("group", {
    name: /^(Deck toolbar|Barre du deck|Panels on screen|Panneaux affichés)$/,
  });
  const barTop = (await bar.boundingBox())?.y ?? 0;
  return lastCard.evaluate((card, limit) => {
    let pane = card.parentElement;
    while (pane && getComputedStyle(pane).overflowY !== "auto") {
      pane = pane.parentElement;
    }
    if (!pane || pane.scrollHeight <= pane.clientHeight) {
      return ["the zone does not scroll"];
    }
    pane.scrollTop = pane.scrollHeight;
    const cardTop = card.getBoundingClientRect().top;
    return [...pane.querySelectorAll("button, summary")]
      .filter((control) => control.checkVisibility())
      .filter((control) => {
        const { top, bottom } = control.getBoundingClientRect();
        return top >= cardTop && bottom > limit;
      })
      .map((control) => control.getAttribute("aria-label") ?? "");
  }, barTop);
}

/**
 * A phone, whose bar shows one panel at a time, and a tablet, whose bar shows
 * two (I-117 requirement 3.4).
 * On both, a row of the list keeps its actions behind "Actions for".
 */
const TAB_BAR_SCREENS = [
  { width: 390, height: 844, view: "list", hasRowActions: true },
  { width: 390, height: 844, view: "grid", hasRowActions: false },
  { width: 768, height: 700, view: "list", hasRowActions: true },
  { width: 768, height: 700, view: "grid", hasRowActions: false },
] as const;

for (const { width, height, view, hasRowActions } of TAB_BAR_SCREENS) {
  test(
    `the last card of each zone stops above the toolbar at ${width} px, ${view} view`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(LONG_DECK);
      await page.setViewportSize({ width, height });
      await openDeckInListView(page, deckId);
      await showDeckAs(page, view);

      for (const zone of [/^Main \(/, /^Sideboard \(/, /^Considering \(/]) {
        await page.getByRole("button", { name: zone }).click();
        const removeLast = page
          .getByRole("button", { name: /^Remove Last Row/ })
          .last();
        const lastCard = removeLast.locator("xpath=..");
        await expect(removeLast).toBeVisible();
        const actions = lastCard.getByRole("button", { name: /^Actions for/ });
        if (hasRowActions) await actions.tap();

        await waitUntilAtRest(lastCard);
        await expect
          .configure({ soft: true })
          .poll(() => hiddenAtTheEnd(lastCard), { message: String(zone) })
          .toEqual([]);
        await page.screenshot({
          path: testInfo.outputPath(`last-card-${zone.source.slice(1, 5)}.png`),
        });
      }
    }
  );
}

test(
  "a phone player opens the menu of the list's last row",
  { tag: "@phone" },
  async ({ page, seededDeck }) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await openDeckInListView(page, deckId);

    await page
      .getByRole("button", { name: /^Actions for Last Row/ })
      .last()
      .tap();
    await page
      .getByRole("button", { name: /^More actions for Last Row/ })
      .tap({ timeout: 10_000 });

    await expect(
      page.getByRole("menuitem", { name: "Add to another deck…" })
    ).toBeVisible();
  }
);

/** The filter's words, by the prefix of the locale's addresses. */
const FILTER_WORDS = {
  "": {
    display: "Layout",
    toggle: "Find a card",
    text: "Name, type or rules text",
    more: "More filters",
    close: "Close the filters",
    category: "Category",
    lands: "Lands",
    showing: "Showing 1 of 32",
    remove: "Remove the filter Category: Lands",
    showInSideboard: "Show 1 card in the Sideboard",
    clear: "Clear all",
  },
  "/fr": {
    display: "Affichage",
    toggle: "Trouver une carte",
    text: "Nom, type ou texte de règles",
    more: "Plus de filtres",
    close: "Fermer les filtres",
    category: "Catégorie",
    lands: "Terrains",
    showing: "1 carte sur 32",
    remove: "Retirer le filtre Catégorie : Terrains",
    showInSideboard: "Voir 1 carte dans la réserve",
    clear: "Tout effacer",
  },
} as const;

for (const prefix of LOCALE_PREFIXES) {
  test(
    `a phone player finds a card inside the deck, ${prefix}/builder/[id]`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const words = FILTER_WORDS[prefix];
      const deckId = await seededDeck.create(DECK);
      await openDeckInListView(page, deckId);
      await page.goto(`${prefix}/builder/${deckId}`);
      const cradle = rowOf(page, prefix, "Gaea's Cradle");
      const mountain = rowOf(page, prefix, "Snow-Covered Mountain");
      await expect(mountain).toBeAttached();
      const locale = prefix === "" ? "en" : "fr";
      const displayButton = page.getByRole("button", {
        name: words.display,
        exact: true,
      });

      for (const width of PHONE_WIDTHS) {
        await page.setViewportSize({ width, height: 780 });
        const sheet = await openDeckDisplaySheet(page, locale);
        await sheet.getByRole("button", { name: words.toggle }).tap();
        const text = page.getByRole("searchbox", { name: words.text });
        await expect(text).toBeFocused();
        await text.fill("cradle");

        // What the words found shows under the bar, without a scroll.
        await expect(page.getByText(words.showing)).toBeVisible();
        await expect(mountain).toHaveCount(0);
        await waitUntilAtRest(cradle);
        await page.screenshot({
          path: testInfo.outputPath(`builder-filter-${width}.png`),
        });
        await expect(cradle).toBeInViewport({ ratio: 0.95 });

        await page.getByRole("button", { name: words.more }).tap();
        await page
          .getByRole("combobox", { name: words.category, exact: true })
          .selectOption(words.lands);
        await expect(page.getByText(words.showing)).toBeVisible();
        await expectNoHorizontalScroll(page);
        const bar = text.locator("xpath=ancestor::section[1]");
        for (const control of await bar
          .locator("button, select, label, input[type=search]")
          .filter({ visible: true })
          .all()) {
          const box = await control.boundingBox();
          expect
            .soft(box?.height, await control.innerText())
            .toBeGreaterThanOrEqual(TOUCH_TARGET);
          expect
            .soft((box?.x ?? 0) + (box?.width ?? 0))
            .toBeLessThanOrEqual(width);
        }
        await page.screenshot({
          path: testInfo.outputPath(`builder-filter-values-${width}.png`),
        });

        // Closed, the fields give their height back; the chips stay.
        await page.getByRole("button", { name: words.close }).tap();
        await expect(text).toHaveCount(0);
        await expect(displayButton).toBeFocused();
        await page.screenshot({
          path: testInfo.outputPath(`builder-filter-closed-${width}.png`),
        });
        await page.getByRole("button", { name: words.remove }).tap();
        await expect(mountain).toHaveCount(0);
        await page
          .getByRole("button", { name: /cradle/ })
          .and(page.getByRole("button", { name: /filter|filtre/ }))
          .tap();
        await expect(mountain).toBeAttached();

        // A card of the Sideboard is one press away, and shows under the bar.
        const again = await openDeckDisplaySheet(page, locale);
        await again.getByRole("button", { name: words.toggle }).tap();
        await text.fill("avenger");
        const goThere = page.getByRole("button", {
          name: words.showInSideboard,
        });
        await expect(goThere).toBeInViewport({ ratio: 0.95 });
        expect((await goThere.boundingBox())?.height).toBeGreaterThanOrEqual(
          TOUCH_TARGET
        );
        await expectNoHorizontalScroll(page);
        await goThere.tap();
        const sideboardTab = page.getByRole("button", {
          name: WORDS[prefix].zones.sideboard,
        });
        await expect(sideboardTab).toBeFocused();
        await expect(sideboardTab).toContainText("1/1");
        await expect(
          rowOf(page, prefix, "Avenger of Zendikar")
        ).toBeInViewport();
        await expectNoHorizontalScroll(page);
        await page.screenshot({
          path: testInfo.outputPath(`builder-filter-sideboard-${width}.png`),
        });

        await page.getByRole("button", { name: words.clear }).tap();
        await page.getByRole("button", { name: words.close }).tap();
        await page
          .getByRole("button", { name: WORDS[prefix].zones.main })
          .tap();
        await expect(mountain).toBeAttached();
      }
    }
  );
}

/** The selection's words, by the prefix of the locale's addresses. */
const SELECTION_WORDS = {
  "": {
    start: "Select several",
    bar: "Selected cards",
    select: (name: string) => `Select ${name}`,
    toConsidering: "→ Considering",
    done: "Done",
    filter: "Find a card",
    text: "Name, type or rules text",
    closeFilter: "Close the filters",
  },
  "/fr": {
    start: "Sélectionner",
    bar: "Cartes sélectionnées",
    select: (name: string) => `Sélectionner ${name}`,
    toConsidering: "→ À considérer",
    done: "Terminer",
    filter: "Trouver une carte",
    text: "Nom, type ou texte de règles",
    closeFilter: "Fermer les filtres",
  },
} as const;

for (const prefix of LOCALE_PREFIXES) {
  test(
    `a phone player selects several cards of the main deck, ${prefix}/builder/[id]`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const words = SELECTION_WORDS[prefix];
      const deckId = await seededDeck.create(LONG_DECK);
      await openDeckInListView(page, deckId);
      await page.goto(`${prefix}/builder/${deckId}`);
      const locale = prefix === "" ? "en" : "fr";
      /** Presses one of the sheet's buttons that close it. */
      const pressInSheet = async (name: string) => {
        const sheet = await openDeckDisplaySheet(page, locale);
        await sheet.getByRole("button", { name, exact: true }).tap();
        await expect(sheet).toHaveCount(0);
      };
      const done = page.getByRole("button", { name: words.done, exact: true });
      const bar = page.getByRole("region", { name: words.bar });
      const boxes = page.getByRole("button", {
        name: new RegExp(`^${words.select("Last Row main")}`),
      });

      for (const width of PHONE_WIDTHS) {
        await page.setViewportSize({ width, height: 780 });
        await pressInSheet(words.start);
        await expect(boxes).toHaveCount(ROWS_PER_ZONE);
        await expectTouchTargets(bar);

        // The bar does not grow at the first tick: the cards stay in place.
        await boxes.first().scrollIntoViewIfNeeded();
        const before = await boxes.nth(1).boundingBox();
        await boxes.first().tap();
        await expect(boxes.first()).toHaveAttribute("aria-pressed", "true");
        expect((await boxes.nth(1).boundingBox())?.y).toBe(before?.y);
        await expect(boxes.nth(1)).toBeInViewport({ ratio: 0.95 });
        await expectTouchTargets(boxes.first().locator("xpath=.."));
        await expectTouchTargets(bar);
        await expectNoHorizontalScroll(page);
        await page.screenshot({
          path: testInfo.outputPath(`builder-select-${width}.png`),
        });

        // The last card stays above the toolbar with the selection bar shown.
        await expect
          .poll(() => hiddenAtTheEnd(boxes.last().locator("xpath=..")))
          .toEqual([]);
        await expect(boxes.last()).toBeInViewport({ ratio: 0.95 });

        await done.tap();
        await expect(bar).toHaveCount(0);
        await expect(boxes).toHaveCount(0);
      }

      // Filter, close the fields, then select among the cards left.
      await pressInSheet(words.filter);
      await page.getByRole("searchbox", { name: words.text }).fill("main 7");
      await page.getByRole("button", { name: words.closeFilter }).tap();
      await pressInSheet(words.start);
      await expect(boxes).toHaveCount(1);
      await boxes.tap();
      // The row slides beside its box: the capture waits for it.
      await waitUntilAtRest(boxes.locator("xpath=..").getByText(/^Last Row/));
      await page.screenshot({
        path: testInfo.outputPath("builder-select-filtered.png"),
      });
      await bar.getByRole("button", { name: words.toConsidering }).tap();
      await expect(boxes).toHaveCount(0);
      await expect(
        page.getByRole("button", { name: WORDS[prefix].zones.considering })
      ).toContainText("9");
      await expect(done).toBeInViewport();
    }
  );
}

test(
  "a phone player presses a figure of the Stats and finds its cards in the Deck",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await page.setViewportSize({ width: 360, height: 780 });
    await openDeckInListView(page, deckId);
    await showPhoneStatistics(page);

    const removal = page.getByRole("button", {
      name: /^Show in the deck: Removal\b/,
    });
    await removal.scrollIntoViewIfNeeded();
    expect((await removal.boundingBox())?.height).toBeGreaterThanOrEqual(
      TOUCH_TARGET
    );
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: testInfo.outputPath("stats-figure.png") });
    await removal.tap();

    await expect(
      page.getByRole("button", { name: "Remove the filter Category: Removal" })
    ).toBeFocused();
    await expect(page.getByText(/^Showing 1 of /)).toBeInViewport();
    await expect(
      rowOf(page, "", "Swords to Plowshares").getByText("Swords to Plowshares")
    ).toBeInViewport();
    await page.screenshot({ path: testInfo.outputPath("deck-figure.png") });
  }
);

test(
  "a phone player holds a card to select it, and files it under a category",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await page.setViewportSize({ width: 360, height: 780 });
    await openDeckInListView(page, deckId);

    // Playwright has no long press for both engines: the finger is a pair of
    // pointer events, half a second apart.
    const name = rowOf(page, "", "Last Row main 0").getByText(
      "Last Row main 0"
    );
    const finger = { pointerType: "touch", isPrimary: true, pointerId: 1 };
    await name.dispatchEvent("pointerdown", finger);
    const box = page.getByRole("button", { name: "Select Last Row main 0" });
    await expect(box).toHaveAttribute("aria-pressed", "true");
    await name.dispatchEvent("pointerup", finger);
    await expect(page.getByText("1 card selected")).toBeVisible();

    await page.getByRole("button", { name: "Category", exact: true }).tap();
    const choices = page.getByRole("group", { name: "Category", exact: true });
    await expect(choices).toBeInViewport({ ratio: 1 });
    await expectTouchTargets(choices);
    await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath("builder-bulk-category.png"),
    });
    await choices.getByRole("button", { name: "Ramp", exact: true }).tap();

    await expect(page.getByRole("button", { name: /^Ramp\b/ })).toContainText(
      "1"
    );
    await expect(box).toHaveAttribute("aria-pressed", "false");
  }
);

test(
  "a phone player ticks a card of the grid from its image",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(LONG_DECK);
    await page.setViewportSize({ width: 360, height: 780 });
    await openDeckInListView(page, deckId);
    await showDeckAs(page, "grid");
    const sheet = await openDeckDisplaySheet(page);
    await sheet.getByRole("button", { name: "Select several" }).tap();

    const tile = page.getByRole("button", { name: "Select Last Row main 0" });
    await tile.tap();
    await expect(tile).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await expect(page.getByText("1 card selected")).toBeVisible();
    await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath("builder-select-grid.png"),
    });
  }
);

/** The least a player sees of the deck on opening it, a warning included (I-117). */
const ROWS_ON_OPENING = [
  { width: 390, height: 844, rows: 5 },
  { width: 360, height: 740, rows: 4 },
] as const;

/** A commander deck of 41 cards, which the stack's card data does not hold: a warning. */
const WARNED_DECK: DeckSeed = {
  name: "Phone Deck Of Forty",
  cards: [
    {
      scryfallId: "00000000-0000-4000-8000-000000000850",
      name: "Ezuri, Renegade Leader",
      typeLine: "Legendary Creature — Elf Warrior",
      colorIdentity: ["G"],
      category: "commander",
      isCommander: true,
      price: 1.5,
    },
    ...Array.from({ length: 40 }, (_, index) => ({
      scryfallId: `00000000-0000-4000-8000-0000000009${String(index).padStart(2, "0")}`,
      name: `Green Card ${index}`,
      colorIdentity: ["G"],
      price: 1.5,
    })),
  ],
};

for (const { width, height, rows } of ROWS_ON_OPENING) {
  test(
    `a phone player sees ${rows} cards on opening a deck at ${width} × ${height}`,
    { tag: "@phone" },
    async ({ page, seededDeck }, testInfo) => {
      const deckId = await seededDeck.create(WARNED_DECK);
      await page.setViewportSize({ width, height });
      await openDeckInListView(page, deckId);
      await expect(
        page
          .getByRole("region", { name: "Card legality" })
          .getByRole("button", { name: "41 cards could not be checked" })
      ).toBeVisible();

      const lines = page
        .getByRole("button", { name: /^Remove Green Card/ })
        .locator("xpath=../../..");
      await waitUntilAtRest(lines.first());
      const seen = await lines.evaluateAll(
        (all, toolbarTop) =>
          all.filter(
            (line) => line.getBoundingClientRect().bottom <= toolbarTop
          ).length,
        (await page.getByRole("group", { name: "Deck toolbar" }).boundingBox())
          ?.y ?? 0
      );
      expect(seen).toBeGreaterThanOrEqual(rows);
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`builder-opening-${width}.png`),
      });
    }
  );
}

test(
  "a phone player sorts the deck from the sheet, and reads the sort once it is closed",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await page.setViewportSize({ width: 360, height: 740 });
    await openDeckInListView(page, deckId);
    await expectTouchTargets(
      page.getByRole("button", { name: /^Main \(/ }).locator("xpath=../..")
    );

    const sheet = await openDeckDisplaySheet(page);
    await expectTouchTargets(sheet);
    await expect(sheet).toBeInViewport({ ratio: 1 });
    await sheet.getByRole("button", { name: "Price", exact: true }).tap();
    await sheet.getByRole("button", { name: "Ungrouped" }).tap();
    await expectNoHorizontalScroll(page);
    await page.screenshot({ path: testInfo.outputPath("display-sheet.png") });
    await sheet.getByRole("button", { name: "Close" }).tap();

    await expect(sheet).toHaveCount(0);
    await expect(page.getByText("Price (ascending) · Ungrouped")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Layout", exact: true })
    ).toBeFocused();
  }
);
