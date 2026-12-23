/**
 * Export formats: from the Export dialog the player copies the deck for
 * Moxfield, MTG Arena and as plain text, downloads the MTGO `.dek` file, reads
 * that MTGO is not yet tested, and copies the Cockatrice `.cod` file with the
 * description and the Considering cards ticked in, and the TableCommander
 * text with the sideboard ticked in, and downloads the screen reader list. When the browser refuses the clipboard,
 * the dialog says so and points to the file.
 * The clipboard and the downloaded file are read back and
 * compared with the seeded deck.
 *
 * Every control is found by role and accessible name. The download buttons
 * are named by their extension, so the MTGO one, the only `.dek`, is the one
 * downloaded; the `.txt` formats are checked through the clipboard.
 *
 * @module e2e/deck-export
 */
import { test, expect } from "./fixtures";
import type { Locator, Page } from "@playwright/test";
import { readFile } from "node:fs/promises";
import {
  fixtureCards,
  openDeckInListView,
  type DeckCardSeed,
  type DeckSeed,
} from "./helpers";

const COMMANDER_ID = "00000000-0000-4000-8000-000000000501";

/** A commander and two main-deck cards, so every section of each format is exercised. */
const EXPORT_DECK: DeckSeed = {
  name: "Deck Export",
  cards: [
    {
      scryfallId: COMMANDER_ID,
      name: "Export Commander",
      manaCost: "{2}{G}",
      cmc: 3,
      typeLine: "Legendary Creature — Test",
      colorIdentity: ["G"],
      category: "commander",
      quantity: 1,
      zone: "main",
      isCommander: true,
    },
    ...fixtureCards(2),
  ],
};

/**
 * A Considering card, which Cockatrice writes only when the player includes
 * it. One copy: the cards route stores at most one copy of a card in a
 * Commander deck (CR 903.5b), whatever the row's zone.
 */
const CONSIDERED_CARD: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-000000000502",
  name: "Considered Card",
  zone: "maybeboard",
};

/**
 * A sideboard card, which the TableCommander text writes only when the player
 * includes the sideboard. One copy, for the same reason as above.
 */
const SIDEBOARD_CARD: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-000000000503",
  name: "Sideboard Card",
  zone: "sideboard",
};

/** A card with a symbol in its rules text, which the screen reader list says in words. */
const SPOKEN_CARD: DeckCardSeed = {
  scryfallId: "00000000-0000-4000-8000-000000000504",
  name: "Spoken Card",
  oracleText: "{T}: Add {C}.",
};

/** Opens the Export dialog from the builder's title bar. */
async function openExport(page: Page): Promise<Locator> {
  await page.getByRole("button", { name: "Export", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Export Options" });
  await expect(dialog).toBeVisible();
  return dialog;
}

/** Copies the deck for `format` and returns what landed on the clipboard. */
async function copyFor(
  page: Page,
  dialog: Locator,
  format: string
): Promise<string> {
  await dialog.getByRole("button", { name: `Copy for ${format}` }).click();
  await expect(dialog.getByRole("button", { name: "Copied!" })).toBeVisible();
  return page.evaluate(() => navigator.clipboard.readText());
}

test.describe("Deck export", () => {
  test("previews the plain text list and copies each text format with its own headers", async ({
    page,
    context,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(EXPORT_DECK);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openDeckInListView(page, deckId);

    const dialog = await openExport(page);
    await expect(dialog.getByText("Deck List (3 cards)")).toBeVisible();
    await expect(dialog.getByRole("textbox")).toHaveValue(
      "Commander\n1 Export Commander\n\nDeck\n1 Fixture Card 0\n1 Fixture Card 1"
    );

    expect(await copyFor(page, dialog, "Moxfield")).toBe(
      "// Commander\n1 Export Commander\n\n// Deck\n1 Fixture Card 0\n1 Fixture Card 1"
    );
    expect(await copyFor(page, dialog, "MTG Arena")).toBe(
      "Commander\n1 Export Commander\n\nDeck\n1 Fixture Card 0\n1 Fixture Card 1"
    );
    expect(await copyFor(page, dialog, "Plain Text")).toBe(
      "Commander\n1 Export Commander\n\nDeck\n1 Fixture Card 0\n1 Fixture Card 1"
    );
  });

  test("says the text was not copied, and to take the file, when the browser refuses the clipboard", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(EXPORT_DECK);
    await page.addInitScript(() => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          writeText: () =>
            Promise.reject(new DOMException("denied", "NotAllowedError")),
        },
      });
    });
    await openDeckInListView(page, deckId);
    const dialog = await openExport(page);
    const copy = dialog.getByRole("button", { name: "Copy for Moxfield" });

    await copy.click();

    await expect(
      dialog.getByText("Could not copy. Download the file instead.")
    ).toBeVisible();
    await expect(copy).toBeVisible();
  });

  test("downloads the MTGO .dek file named after the deck, with one Cards row per card", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(EXPORT_DECK);
    await openDeckInListView(page, deckId);
    const dialog = await openExport(page);

    const download = page.waitForEvent("download");
    await dialog.getByRole("button", { name: ".dek" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("deck_export.dek");

    const path = await file.path();
    const xml = await readFile(path, "utf8");
    expect(xml).toContain('<?xml version="1.0" encoding="utf-8"?>');
    expect(xml).toContain(
      '<Cards CatID="0" Quantity="1" Sideboard="false" Name="Export Commander" />'
    );
    expect(xml).toContain(
      '<Cards CatID="0" Quantity="1" Sideboard="false" Name="Fixture Card 0" />'
    );
    expect(xml).toContain(
      '<Cards CatID="0" Quantity="1" Sideboard="false" Name="Fixture Card 1" />'
    );
  });

  // I-50 requirement 4.6: the command zone apart from the library, face up.
  test("downloads the Tabletop Simulator file with the commander beside a face-down library", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(EXPORT_DECK);
    await openDeckInListView(page, deckId);
    const dialog = await openExport(page);

    const download = page.waitForEvent("download");
    await dialog
      .getByRole("button", { name: "Download Tabletop Simulator file (.json)" })
      .click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("deck_export.json");

    const save: unknown = JSON.parse(await readFile(await file.path(), "utf8"));
    expect(save).toMatchObject({
      ObjectStates: [
        { Nickname: "Export Commander", Transform: { rotZ: 0 } },
        {
          Name: "Deck",
          Transform: { rotZ: 180 },
          ContainedObjects: [
            { Nickname: "Fixture Card 0" },
            { Nickname: "Fixture Card 1" },
          ],
        },
      ],
    });
  });

  // AC-24-100: headings by zone, costs in words, the whole rules text.
  test("downloads the screen reader list with a heading per zone, its costs and symbols in words", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create({
      ...EXPORT_DECK,
      cards: [...(EXPORT_DECK.cards ?? []), SPOKEN_CARD],
    });
    await openDeckInListView(page, deckId);
    const dialog = await openExport(page);

    const download = page.waitForEvent("download");
    await dialog
      .getByRole("button", { name: "Download the screen reader list" })
      .click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("deck_export_spoken.html");

    // A tab of its own, as the player opens the file: the builder still runs in this one.
    const list = await page.context().newPage();
    await list.setContent(await readFile(await file.path(), "utf8"));
    const headings = list.getByRole("heading", { level: 2 });
    await expect(headings).toHaveText([
      "Commander, 1 card",
      "Main deck, 3 cards",
    ]);
    await expect(list.getByText("Mana cost: 2, Green")).toBeVisible();
    await expect(list.getByText("Tap: Add Colorless.")).toBeVisible();
  });

  // I-50 requirement 5.5: no person has imported the MTGO fixture into Magic
  // Online, so its row promises nothing; Moxfield's export is I-10's (3.7).
  test("says the MTGO file has not been tested with MTGO, and claims nothing for Moxfield", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(EXPORT_DECK);
    await openDeckInListView(page, deckId);
    const dialog = await openExport(page);

    await expect(
      dialog.getByText("Not yet tested with MTGO", { exact: true })
    ).toBeVisible();
    await expect(dialog.getByText("Not yet tested with Moxfield")).toHaveCount(
      0
    );
  });

  test("copies the Cockatrice file with the deck description and the Considering cards once the player includes them", async ({
    page,
    context,
    request,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create({
      ...EXPORT_DECK,
      cards: [...(EXPORT_DECK.cards ?? []), CONSIDERED_CARD],
    });
    const described = await request.patch(`/api/decks/${deckId}`, {
      data: { description: "Ramp & value." },
    });
    expect(described.ok(), await described.text()).toBe(true);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openDeckInListView(page, deckId);
    const dialog = await openExport(page);

    await dialog
      .getByRole("checkbox", {
        name: "Include the deck description in the Cockatrice file",
      })
      .check();
    await dialog
      .getByRole("checkbox", {
        name: "Include the Considering cards in the Cockatrice file, in its maybeboard",
      })
      .check();

    const cod = await copyFor(page, dialog, "Cockatrice");
    expect(cod).toContain("<comments>Ramp &amp; value.</comments>");
    expect(cod).toMatch(
      /<zone name="maybeboard">\n {8}<card number="1" name="Considered Card"[^>]*\/>\n {4}<\/zone>/
    );
  });

  test("copies the TableCommander text with the sideboard under Sideboard once the player includes it", async ({
    page,
    context,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create({
      ...EXPORT_DECK,
      cards: [...(EXPORT_DECK.cards ?? []), SIDEBOARD_CARD],
    });
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await openDeckInListView(page, deckId);
    const dialog = await openExport(page);

    await dialog
      .getByRole("checkbox", {
        name: "Include the sideboard in the TableCommander text",
      })
      .check();

    // A line ends with " (SET) NUM" only when the printing could be read.
    expect(await copyFor(page, dialog, "TableCommander")).toMatch(
      /\nDeck\n1 Fixture Card 0\b.*\n1 Fixture Card 1\b.*\n\nSideboard\n1 Sideboard Card( \(\w+\) \S+)?$/
    );
  });
});
