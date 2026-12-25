/**
 * Visual stability of the deck editor: a computer's screen shows two rows of the
 * grid under the bars, the commander banner keeps its box while
 * the warnings open and close, hovering a row opens a fixed preview that does
 * not push the row, the view and density toggles are targets of 24 px or more,
 * and the grid's commander tile, a sideboard grid tile, the commander banner
 * and a list row show their 24 px move, remove, "Set as commander",
 * "Change printing" and "Add a note" buttons to the keyboard.
 *
 * A main-deck grid tile's remove button, a list row's quantity stepper, a
 * double-faced row's Turn over button, the deck description's Edit button and
 * a sideboard card's selection box, in grid and list view, get the same
 * keyboard and 24 px check. A list row's "Why <card> is in the deck" button,
 * always shown, gets the 24 px check alone.
 *
 * The banner is found by its group name, the row by its "Remove {name}" button
 * and the preview by its image name (audit TT-11). The row's name text is not
 * unique: the "Card to explain" select in the stats panel repeats it as an
 * option.
 *
 * @module e2e/deck-editor-visual
 */
import type { Locator } from "@playwright/test";
import { test, expect } from "./fixtures";
import {
  deckCardRow,
  openDeckInListView,
  suppressOnboarding,
  waitForBuilder,
  type DeckCardSeed,
  type DeckSeed,
} from "./helpers";

const COMMANDER_ID = "00000000-0000-4000-8000-000000000301";
const SPELL_ID = "00000000-0000-4000-8000-000000000302";

const RED_ONE_DROP = {
  manaCost: "{R}",
  cmc: 1,
  quantity: 1,
  imageUri: "https://cards.scryfall.io/normal/front/a/b/visual.jpg",
};

/** A red commander and one red instant, both with an image, so the banner and the preview render. */
const VISUAL_CARDS: readonly DeckCardSeed[] = [
  {
    ...RED_ONE_DROP,
    scryfallId: COMMANDER_ID,
    name: "Visual Commander",
    zone: "main",
    isCommander: true,
    category: "commander",
    typeLine: "Legendary Creature",
    colorIdentity: ["R"],
  },
  {
    ...RED_ONE_DROP,
    scryfallId: SPELL_ID,
    name: "Visual Spell",
    zone: "main",
    isCommander: false,
    category: "instant",
    typeLine: "Instant",
    colorIdentity: ["R"],
  },
];

const VISUAL_DECK: DeckSeed = {
  name: "Deck Editor Visual",
  cards: VISUAL_CARDS,
};

const LEGEND_ID = "00000000-0000-4000-8000-000000000304";

/** The visual deck plus a legendary creature in the main deck, so its row offers "Set as commander". */
const LEGEND_DECK: DeckSeed = {
  name: "Deck Editor Visual Legend",
  cards: [
    ...VISUAL_CARDS,
    {
      ...RED_ONE_DROP,
      scryfallId: LEGEND_ID,
      name: "Visual Legend",
      zone: "main",
      isCommander: false,
      category: "creature",
      typeLine: "Legendary Creature — Goblin",
      colorIdentity: ["R"],
    },
  ],
};

const MOUNTAIN_ID = "00000000-0000-4000-8000-000000000305";

/** The visual deck plus three Mountains, so the land's row offers both − and +. */
const MOUNTAIN_DECK: DeckSeed = {
  name: "Deck Editor Visual Mountains",
  cards: [
    ...VISUAL_CARDS,
    {
      scryfallId: MOUNTAIN_ID,
      name: "Mountain",
      manaCost: "",
      cmc: 0,
      quantity: 3,
      zone: "main",
      isCommander: false,
      category: "land",
      typeLine: "Basic Land — Mountain",
      colorIdentity: [],
    },
  ],
};

const DELVER_ID = "00000000-0000-4000-8000-000000000306";

/**
 * The visual deck plus a double-faced card, so its row offers "Turn over".
 * The editor rebuilds the faces of a stored row from its `Front // Back` name,
 * type line and text. A row with a cost and no text is an old split or
 * adventurer card, which has no back.
 */
const DOUBLE_FACED_DECK: DeckSeed = {
  name: "Deck Editor Visual Double-Faced",
  cards: [
    ...VISUAL_CARDS,
    {
      scryfallId: DELVER_ID,
      name: "Delver of Secrets // Insectile Aberration",
      manaCost: "{U}",
      cmc: 1,
      quantity: 1,
      zone: "main",
      isCommander: false,
      category: "creature",
      typeLine: "Creature — Human Wizard // Creature — Human Insect",
      oracleText:
        "At the beginning of your upkeep, look at the top card of your library. You may reveal that card. If an instant or sorcery card is revealed this way, transform this creature. // Flying",
      colorIdentity: ["U"],
    },
  ],
};

const SIDEBOARD_ID = "00000000-0000-4000-8000-000000000303";

/** The visual deck plus one sideboard card, so the Sideboard tab has a grid tile. */
const SIDEBOARD_DECK: DeckSeed = {
  name: "Deck Editor Visual Sideboard",
  cards: [
    ...VISUAL_CARDS,
    {
      ...RED_ONE_DROP,
      scryfallId: SIDEBOARD_ID,
      name: "Visual Sideboard Card",
      zone: "sideboard",
      isCommander: false,
      category: "instant",
      typeLine: "Instant",
      colorIdentity: ["R"],
    },
  ],
};

/**
 * Where `element` sits in the layout: its top as if no ancestor were scrolled,
 * and its height, in CSS pixels.
 *
 * Not `boundingBox()`, which reads the screen: Playwright scrolls a button into
 * view before it clicks it, and on 2026-12-20 that scroll alone moved the whole
 * three-column area of the builder by 13 px, with no box moving inside it. Each
 * ancestor's `scrollTop`, the document's included, is added back, so only a
 * change of layout moves this reading.
 */
function layoutBox(
  element: Locator
): Promise<{ readonly y: number; readonly height: number }> {
  return element.evaluate((node) => {
    let scrolled = 0;
    for (let up = node.parentElement; up; up = up.parentElement) {
      scrolled += up.scrollTop;
    }
    const box = node.getBoundingClientRect();
    return { y: box.top + scrolled, height: box.height };
  });
}

test.describe("Deck editor visual stability", () => {
  test("keeps the commander banner box stable while warnings open and close", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await openDeckInListView(page, deckId);
    const banner = page.getByRole("group", { name: "Visual Commander" });
    await expect(banner).toBeVisible();
    const before = await layoutBox(banner);
    expect(before.height).toBeCloseTo(44, 0);

    await page.getByRole("button", { name: "Dismiss deck warnings" }).click();
    const dismissed = await layoutBox(banner);
    expect(dismissed.height).toBeCloseTo(before.height, 0);
    expect(dismissed.y).toBeCloseTo(before.y, 0);

    await page.getByRole("button", { name: "Toggle deck warnings" }).click();
    const reopened = await layoutBox(banner);
    expect(reopened.height).toBeCloseTo(before.height, 0);
    expect(reopened.y).toBeCloseTo(before.y, 0);
  });

  test("opens a fixed card preview without moving the card row", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await openDeckInListView(page, deckId);
    const row = deckCardRow(page, "Visual Spell");
    await expect(row).toBeVisible();
    // Measure the settled row, not its entrance translation. The row is the
    // button's parent: it animates in, the button does not.
    await expect(row.locator("..")).toHaveCSS("transform", "none");
    const before = await row.boundingBox();

    await row.hover();
    const preview = page.getByRole("img", { name: "Visual Spell" });
    await expect(preview).toBeVisible();
    const position = await preview.evaluate((node) => {
      const parent = node.parentElement;
      return parent ? getComputedStyle(parent).position : "";
    });
    expect(position).toBe("fixed");

    const after = await row.boundingBox();
    expect(after).toEqual(before);
  });

  // I-37: on a 900 px screen the bars above the grid left one row of cards.
  test("shows the commander and the first group's whole row at 1440 by 900, in French", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);
    await page.setViewportSize({ width: 1440, height: 900 });
    await suppressOnboarding(page);
    await page.goto(`/fr/builder/${deckId}`);

    const sort = page.getByRole("button", { name: "CMC", exact: true });
    const fold = page.getByRole("button", { name: "Tout replier" });
    await expect(fold).toBeVisible();
    // One line: the last control is beside the first.
    expect((await layoutBox(fold)).y).toBeCloseTo((await layoutBox(sort)).y, 0);

    const tile = page.locator("[data-deck-card]", {
      has: page.getByRole("button", { name: /Visual Spell/ }),
    });
    await expect(tile).toBeInViewport({ ratio: 1 });
  });

  test.describe("on a 1024 px touch screen", () => {
    test.use({
      viewport: { width: 1024, height: 768 },
      hasTouch: true,
      isMobile: true,
    });

    // It shows no tooltip, the only words of a button drawn as an icon alone.
    for (const [locale, names] of [
      ["en", ["Find a card", "Select several", "Collapse all"]],
      ["fr", ["Trouver une carte", "Sélectionner", "Tout replier"]],
    ] as const) {
      test(`shows the toolbar's words, in ${locale}`, async ({
        page,
        seededDeck,
      }) => {
        const deckId = await seededDeck.create(VISUAL_DECK);
        await suppressOnboarding(page);
        await page.goto(`/${locale}/builder/${deckId}`);

        for (const name of names) {
          const button = page.getByRole("button", { name, exact: true });
          await expect(button).toBeVisible();
          const words = await layoutBox(button.getByText(name));
          expect(words.height).toBeGreaterThan(10);
          expect((await layoutBox(button)).height).toBeGreaterThanOrEqual(44);
        }
      });
    }
  });

  // WCAG 2.2 SC 2.5.8 (https://www.w3.org/TR/WCAG22/#target-size-minimum,
  // read 2026-11-26): each target is at least 24 by 24 px, and 24 px circles
  // centred on neighbouring targets do not overlap. The toggles were 20 px
  // (design audit S3); the segmented control makes them 28 px.
  test("sizes every view and density toggle at 24 px or more, with room between them", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    const toolbar = page.getByRole("toolbar", { name: "Deck view" });
    await toolbar.getByRole("button", { name: "Grid view" }).click();
    const toggles = [
      toolbar.getByRole("button", { name: "List view" }),
      toolbar.getByRole("button", { name: "Grid view" }),
      ...[2, 3, 4, 6, 8].map((count) =>
        toolbar.getByRole("button", { name: `${count} cards per row` })
      ),
    ];
    await expect(
      toolbar.getByRole("button", { name: "8 cards per row" })
    ).toBeVisible();

    const boxes = await Promise.all(
      toggles.map((toggle) => toggle.boundingBox())
    );
    for (const box of boxes) {
      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
    const centres = boxes.map((box) => (box ? box.x + box.width / 2 : 0));
    const gaps = centres
      .slice(1)
      .map((centre, index) => centre - (centres[index] ?? 0));
    expect(Math.min(...gaps)).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7, 4.1.2 and 2.5.8): the grid
  // tile's remove button read as "×", was 20 px, and the partner's and the
  // companion's stayed invisible when focused.
  test("shows the commander tile's remove button to the keyboard, named and 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await page
      .getByRole("toolbar", { name: "Deck view" })
      .getByRole("button", { name: "Grid view" })
      .click();
    const remove = page.getByRole("button", {
      name: "Remove commander",
      exact: true,
    });

    // Reach the button by keyboard, so that it matches :focus-visible.
    await remove.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");

    await expect(remove).toBeFocused();
    await expect(remove).toHaveCSS("opacity", "1");
    const box = await remove.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): the commander
  // banner's remove button above both views was 20 px.
  test("shows the commander banner's remove button to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await openDeckInListView(page, deckId);
    const remove = page
      .getByRole("group", { name: "Visual Commander" })
      .getByRole("button", { name: "Remove Visual Commander", exact: true });

    // Reach the button by keyboard, so that it matches :focus-visible.
    await remove.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");

    await expect(remove).toBeFocused();
    await expect(remove).toHaveCSS("opacity", "1");
    const box = await remove.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a Sideboard or
  // Considering grid tile's remove button was 20 px.
  test("shows a sideboard grid tile's remove button to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(SIDEBOARD_DECK);

    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await page
      .getByRole("toolbar", { name: "Deck view" })
      .getByRole("button", { name: "Grid view" })
      .click();
    await page.getByRole("button", { name: /^Sideboard \(\d+\)$/ }).click();
    const remove = deckCardRow(page, "Visual Sideboard Card");

    // Reach the button by keyboard, so that it matches :focus-visible.
    await remove.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");

    await expect(remove).toBeFocused();
    await expect(remove).toHaveCSS("opacity", "1");
    const box = await remove.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a main-deck
  // grid tile's remove button was 20 px.
  test("shows a main-deck grid tile's remove button to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await page
      .getByRole("toolbar", { name: "Deck view" })
      .getByRole("button", { name: "Grid view" })
      .click();
    const remove = deckCardRow(page, "Visual Spell");

    // Reach the button by keyboard, so that it matches :focus-visible.
    await remove.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");

    await expect(remove).toBeFocused();
    await expect(remove).toHaveCSS("opacity", "1");
    const box = await remove.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a list row's
  // Move to Considering, Move to Sideboard and Remove buttons were 16 px.
  test("shows a list row's move and remove buttons to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await openDeckInListView(page, deckId);
    await expect(deckCardRow(page, "Visual Spell")).toBeAttached();

    for (const action of [
      page.getByRole("button", { name: "Move Visual Spell to Considering" }),
      page.getByRole("button", { name: "Move Visual Spell to Sideboard" }),
      deckCardRow(page, "Visual Spell"),
    ]) {
      // Reach the button by keyboard, so that it matches :focus-visible.
      await action.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");

      await expect(action).toBeFocused();
      await expect(action).toHaveCSS("opacity", "1");
      const box = await action.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a list row's
  // Set as commander and Change printing buttons were 16 px.
  test("shows a list row's Set as commander and Change printing buttons to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(LEGEND_DECK);

    await openDeckInListView(page, deckId);
    await expect(deckCardRow(page, "Visual Legend")).toBeAttached();

    for (const action of [
      page.getByRole("button", { name: "Set Visual Legend as commander" }),
      page.getByRole("button", {
        name: "Change the printing of Visual Legend",
      }),
    ]) {
      // Reach the button by keyboard, so that it matches :focus-visible.
      await action.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");

      await expect(action).toBeFocused();
      await expect(action).toHaveCSS("opacity", "1");
      const box = await action.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a list row's
  // Add a note button showed on hover alone and was 16 px.
  test("shows a list row's Add a note button to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await openDeckInListView(page, deckId);
    await expect(deckCardRow(page, "Visual Spell")).toBeAttached();

    const addNote = page.getByRole("button", {
      name: "Add a note to Visual Spell",
    });
    // Reach the button by keyboard, so that it matches :focus-visible.
    await addNote.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");

    await expect(addNote).toBeFocused();
    await expect(addNote).toHaveCSS("opacity", "1");
    const box = await addNote.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a list row's
  // quantity stepper, − and +, showed on hover alone and was 16 px.
  test("shows a list row's Remove a copy and Add a copy buttons to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(MOUNTAIN_DECK);

    await openDeckInListView(page, deckId);
    await expect(deckCardRow(page, "Mountain")).toBeAttached();

    for (const step of [
      page.getByRole("button", { name: "Remove a copy of Mountain" }),
      page.getByRole("button", { name: "Add a copy of Mountain" }),
    ]) {
      // Reach the button by keyboard, so that it matches :focus-visible.
      await step.focus();
      await page.keyboard.press("Shift+Tab");
      await page.keyboard.press("Tab");

      await expect(step).toBeFocused();
      await expect(step).toHaveCSS("opacity", "1");
      const box = await step.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    }
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a double-faced
  // card's row offers Turn over, which showed on hover alone and was about
  // 14 px tall.
  test("shows a double-faced list row's Turn over button to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(DOUBLE_FACED_DECK);

    await openDeckInListView(page, deckId);
    await expect(
      deckCardRow(page, "Delver of Secrets // Insectile Aberration")
    ).toBeAttached();

    const turnOver = page.getByRole("button", {
      name: "Turn over: Insectile Aberration",
    });
    // Reach the button by keyboard, so that it matches :focus-visible.
    await turnOver.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");

    await expect(turnOver).toBeFocused();
    await expect(turnOver).toHaveCSS("opacity", "1");
    const box = await turnOver.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.5.8): a list row's "Why <card>
  // is in the deck" button, always shown, was 20 px.
  test("sizes a list row's Why this card is in the deck button at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await openDeckInListView(page, deckId);
    // Each row's button names its card, so this one is found by name.
    const explain = page.getByRole("button", {
      name: "Why Visual Spell is in the deck",
    });

    await expect(explain).toBeVisible();
    const box = await explain.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): the deck
  // description's Edit button, in the details panel, showed on hover alone and
  // was 16 px.
  test("shows the deck description's Edit button to the keyboard at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(VISUAL_DECK);

    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);

    const edit = page.getByRole("button", {
      name: "Edit description",
      exact: true,
    });
    // Reach the button by keyboard, so that it matches :focus-visible.
    await edit.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");

    await expect(edit).toBeFocused();
    await expect(edit).toHaveCSS("opacity", "1");
    const box = await edit.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): the box that
  // picks a Sideboard or Considering card for the bulk actions was 20 px in a
  // grid tile and 16 px in a list row.
  for (const view of ["Grid view", "List view"] as const) {
    test(`shows a sideboard card's selection box to the keyboard at 24 px or more (${view})`, async ({
      page,
      seededDeck,
    }) => {
      const deckId = await seededDeck.create(SIDEBOARD_DECK);

      await suppressOnboarding(page);
      await page.goto(`/builder/${deckId}`);
      await waitForBuilder(page);
      await page
        .getByRole("toolbar", { name: "Deck view" })
        .getByRole("button", { name: view })
        .click();
      await page.getByRole("button", { name: /^Sideboard \(\d+\)$/ }).click();
      const select = page.getByRole("button", {
        name: "Select Visual Sideboard Card",
        exact: true,
      });

      // Reach the box by keyboard, so that it matches :focus-visible.
      await select.focus();
      await page.keyboard.press("Tab");
      await page.keyboard.press("Shift+Tab");

      await expect(select).toBeFocused();
      await expect(select).toHaveCSS("opacity", "1");
      const box = await select.boundingBox();
      expect(box?.width).toBeGreaterThanOrEqual(24);
      expect(box?.height).toBeGreaterThanOrEqual(24);
    });
  }
});
