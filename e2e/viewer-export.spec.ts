/**
 * A visitor without an account exports a deck they can read (I-50 requirement
 * 5.2). The browser of this project holds no session; the API calls run as the
 * deck's owner through the server-side test bypass.
 *
 * The journeys: a public deck exported by keyboard, as text and as an MTGO
 * file, without the note its owner wrote on a card; then a shared deck, on a
 * phone-wide screen in French, whose dialog says which files a link cannot
 * feed.
 *
 * @module e2e/viewer-export
 */
import { readFile } from "node:fs/promises";
import { test, expect } from "./fixtures";
import {
  publishDeckThroughApi,
  shareDeckThroughApi,
  suppressOnboarding,
  type DeckSeed,
} from "./helpers";

const OWNER_NOTE = "Cut this before Friday";

const EXPORTED_DECK: DeckSeed = {
  name: "Viewer Export Journey",
  cards: [
    {
      scryfallId: "d0d33d52-3d28-4635-b985-51e126289259",
      name: "Atraxa, Praetors' Voice",
      category: "commander",
      isCommander: true,
      imageUri:
        "https://cards.scryfall.io/grid/front/d/0/d0d33d52-3d28-4635-b985-51e126289259.webp",
    },
    {
      scryfallId: "fc817e07-c1f3-469f-9cf7-0945dea7400f",
      name: "Sol Ring",
      category: "artifact",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000641",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 35,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000642",
      name: "Negate",
      category: "instant",
      zone: "sideboard",
    },
  ],
};

const MOXFIELD_TEXT = [
  "// Commander",
  "1 Atraxa, Praetors' Voice",
  "",
  "// Deck",
  "1 Sol Ring",
  "35 Forest",
  "",
  "// Sideboard",
  "1 Negate",
].join("\n");

test.describe("Export of a deck by a visitor", () => {
  test("a public deck is copied and downloaded without an account, by keyboard, and without the owner's note", async ({
    page,
    context,
    request,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(EXPORTED_DECK);
    const stored = await request.get(`/api/decks/${deckId}`);
    const { cards }: { cards: { id: string; name: string }[] } =
      await stored.json();
    const solRing = cards.find((card) => card.name === "Sol Ring");
    const noted = await request.patch(
      `/api/decks/${deckId}/cards/${solRing?.id}`,
      { data: { notes: OWNER_NOTE } }
    );
    expect(noted.ok(), await noted.text()).toBe(true);
    await publishDeckThroughApi(request, deckId);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await suppressOnboarding(page);

    await page.goto(`/deck/${deckId}`);
    const exportButton = page.getByRole("button", {
      name: "Export",
      exact: true,
    });
    await exportButton.press("Enter");
    const dialog = page.getByRole("dialog", { name: "Export Options" });
    await expect(dialog.getByRole("textbox")).toHaveValue(/1 Sol Ring/);
    await expect(dialog.getByRole("textbox")).not.toHaveValue(
      new RegExp(OWNER_NOTE)
    );

    await dialog.getByRole("button", { name: "Copy for Moxfield" }).click();
    await expect(dialog.getByRole("button", { name: "Copied!" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      MOXFIELD_TEXT
    );

    const download = page.waitForEvent("download");
    await dialog.getByRole("button", { name: ".dek" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("viewer_export_journey.dek");
    const xml = await readFile(await file.path(), "utf8");
    expect(xml).toContain('Quantity="35" Sideboard="false" Name="Forest"');
    expect(xml).not.toContain(OWNER_NOTE);

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(exportButton).toBeFocused();
  });

  test("a share link offers the text lists and names the files it cannot feed, in French", async ({
    page,
    context,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(EXPORTED_DECK);
    const token = await shareDeckThroughApi(request, deckId);
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(`/fr/share/${token}`);
    const exportButton = page.getByRole("button", {
      name: "Exporter",
      exact: true,
    });
    await expect(exportButton).toBeVisible();
    await page.waitForLoadState("networkidle");
    await testInfo.attach("share page", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await exportButton.click();
    const dialog = page.getByRole("dialog", { name: "Options d’export" });
    await dialog.getByRole("button", { name: "Copier pour Moxfield" }).click();
    await expect(dialog.getByRole("button", { name: "Copié !" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      MOXFIELD_TEXT
    );

    await expect(
      dialog.getByRole("button", { name: "Copier pour MTGO" })
    ).toHaveCount(0);
    const withheld = dialog.getByText(/^Non proposés ici\s: MTG Arena, MTGO,/);
    await withheld.scrollIntoViewIfNeeded();
    await expect(withheld).toBeInViewport();
    await testInfo.attach("export dialog", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  });
});
