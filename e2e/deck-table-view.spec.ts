/**
 * The table view of a deck, for a player reading a list beside a webcam (I-50
 * requirement 6.1). The browser of this project holds no session, so it is an
 * opponent with a link; the API calls run as the deck's owner through the
 * server-side test bypass.
 *
 * The journeys: from the public deck page to its table view by keyboard, a
 * search, and a card opened and closed; the deck read card by card with the
 * arrow keys (I-93); then the same view behind a share link, on a phone in
 * French, upright and sideways, until the owner revokes the link.
 *
 * @module e2e/deck-table-view
 */
import { test, expect } from "./fixtures";
import {
  publishDeckThroughApi,
  shareDeckThroughApi,
  suppressOnboarding,
  type DeckSeed,
} from "./helpers";

const TABLE_DECK: DeckSeed = {
  name: "Deck Table View Journey",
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
      imageUri:
        "https://cards.scryfall.io/grid/front/f/c/fc817e07-c1f3-469f-9cf7-0945dea7400f.webp",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000631",
      name: "Arcane Signet",
      category: "artifact",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000632",
      name: "Forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 35,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000633",
      name: "Negate",
      category: "instant",
      zone: "sideboard",
    },
  ],
};

test.describe("Table view of a deck", () => {
  test("a visitor reaches it from the public deck page, finds a card and reads it, by keyboard", async ({
    page,
    request,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(TABLE_DECK);
    await publishDeckThroughApi(request, deckId);
    await suppressOnboarding(page);

    await page.goto(`/deck/${deckId}`);
    await page.getByRole("link", { name: "Table view" }).press("Enter");
    await expect(page).toHaveURL(new RegExp(`/deck/${deckId}/table$`));

    // The sideboard is not on the table: 1 commander, 2 artifacts, 35 lands.
    await expect(page.getByText("38 cards")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Artifacts 2" })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Negate" })).toHaveCount(0);

    await page.getByRole("searchbox").fill("sol");
    await expect(page.getByRole("status")).toHaveText("1 card found");
    await expect(page.getByRole("button", { name: "35 Forest" })).toHaveCount(
      0
    );

    const solRing = page.getByRole("button", { name: "Sol Ring" });
    await solRing.press("Enter");
    const card = page.getByRole("dialog", { name: "Sol Ring" });
    await expect(card.getByRole("img", { name: "Sol Ring" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(card).toBeHidden();
    await expect(solRing).toBeFocused();

    await page.getByRole("link", { name: "Back to the deck" }).click();
    await expect(page).toHaveURL(new RegExp(`/deck/${deckId}$`));
  });

  test("a visitor reads the deck card by card with the keyboard, commander included", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(TABLE_DECK);
    await publishDeckThroughApi(request, deckId);
    await suppressOnboarding(page);
    await page.goto(`/deck/${deckId}/table`);

    const commander = page.getByRole("button", {
      name: "Atraxa, Praetors' Voice",
    });
    await commander.press("Enter");
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("status")).toHaveText(
      "Atraxa, Praetors' Voice, 1 of 4"
    );
    await expect(dialog).toHaveCSS("opacity", "1");
    await page.waitForLoadState("networkidle");
    await testInfo.attach("card dialog", {
      body: await page.screenshot(),
      contentType: "image/png",
    });

    for (const place of [
      "Arcane Signet, 2 of 4",
      "Sol Ring, 3 of 4",
      "Forest, 4 of 4",
    ]) {
      await page.keyboard.press("ArrowRight");
      await expect(dialog.getByRole("status")).toHaveText(place);
    }
    await expect(
      dialog.getByRole("button", { name: "Next card" })
    ).toHaveAttribute("aria-disabled", "true");

    await dialog.getByRole("button", { name: "Previous card" }).press("Enter");
    await expect(
      page.getByRole("dialog", { name: "Sol Ring" }).getByRole("img")
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(commander).toBeFocused();
  });

  test("a share link has it too, in French on a phone, until the owner revokes the link", async ({
    page,
    request,
    seededDeck,
  }, testInfo) => {
    const deckId = await seededDeck.create(TABLE_DECK);
    const token = await shareDeckThroughApi(request, deckId);
    await suppressOnboarding(page);
    await page.setViewportSize({ width: 390, height: 844 });

    await page.goto(`/fr/share/${token}`);
    const toTableView = page.getByRole("link", { name: "Vue de table" });
    await expect(toTableView).toBeVisible();
    await page.waitForLoadState("networkidle");
    await testInfo.attach("share page", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
    await toTableView.click();
    await expect(page).toHaveURL(new RegExp(`/fr/share/${token}/table$`));
    await expect(
      page.getByRole("heading", { name: "Terrains 35" })
    ).toBeVisible();
    await page.waitForLoadState("networkidle");
    await testInfo.attach("table view", {
      body: await page.screenshot(),
      contentType: "image/png",
    });

    await page.getByRole("button", { name: "Atraxa, Praetors' Voice" }).click();
    const sheet = page.getByRole("dialog", { name: "Atraxa, Praetors' Voice" });
    await expect(sheet).toBeVisible();
    // The sheet fades in: the capture waits for it.
    await expect(sheet).toHaveCSS("opacity", "1");
    await expect(sheet.getByRole("button", { name: "Fermer" })).toBeInViewport({
      ratio: 1,
    });
    await page.waitForLoadState("networkidle");
    await testInfo.attach("card sheet", {
      body: await page.screenshot(),
      contentType: "image/png",
    });

    // Upright on the smallest phone, then sideways: nothing to scroll for.
    const anySheet = page.getByRole("dialog");
    const next = anySheet.getByRole("button", { name: "Carte suivante" });
    await next.click();
    await next.click();
    await expect(anySheet.getByRole("status")).toHaveText("Sol Ring, 3 sur 4");
    for (const viewport of [
      { width: 360, height: 640 },
      { width: 844, height: 390 },
    ]) {
      await page.setViewportSize(viewport);
      for (const control of [
        anySheet.getByRole("button", { name: "Carte précédente" }),
        anySheet.getByRole("img", { name: "Sol Ring" }),
        next,
      ]) {
        await expect(control).toBeInViewport({ ratio: 1 });
      }
      await testInfo.attach(`card sheet ${viewport.width}`, {
        body: await page.screenshot(),
        contentType: "image/png",
      });
    }

    await anySheet.getByRole("button", { name: "Fermer" }).click();
    await expect(anySheet).toBeHidden();

    const revoked = await request.delete(`/api/decks/${deckId}/share`);
    expect(revoked.ok(), await revoked.text()).toBe(true);
    await page.reload();
    await expect(
      page.getByRole("heading", { name: "Page introuvable" })
    ).toBeVisible();
  });
});
