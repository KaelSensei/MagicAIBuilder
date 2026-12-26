/**
 * The collection page and the search filter it feeds, for a signed-in player.
 *
 * Signed in, because the page's quantity controls, the "Only cards I own"
 * search filter and the search grid's "Own" button read the client session:
 * without one the filter reports a guest and searches nothing, and the button
 * is not rendered. The collection is one per account, so every row a test adds
 * is booked with `seededCollection` and deleted afterwards.
 *
 * Every control is found by role and accessible name. The card is a real one,
 * so the "Add Card" dialog can find it on Scryfall.
 *
 * @module e2e/collection.authed
 */
import { test, expect } from "./fixtures";
import type { Page } from "@playwright/test";
import { fixtureCards, openDeckInListView, type DeckSeed } from "./helpers";

const OWNED_PRINTING_ID = "00000000-0000-4000-8000-000000000601";

const COLLECTION_DECK: DeckSeed = {
  name: "Collection Search Deck",
  cards: fixtureCards(1),
};

/** The quantity field of a collection row, named after its card. */
function quantityOf(page: Page, name: string) {
  return page.getByRole("spinbutton", { name: `Quantity owned for ${name}` });
}

/** The next PATCH on a collection row: a quantity change. */
function quantitySave(page: Page) {
  return page.waitForResponse(
    (response) =>
      response.request().method() === "PATCH" &&
      response.url().includes("/api/collection/")
  );
}

test.describe("Collection page (signed in)", () => {
  test("adds a card from the dialog, then steps its quantity up and down, and the number stays", async ({
    page,
    seededCollection,
  }) => {
    // Booked before the add, so a failure midway still leaves a clean collection.
    seededCollection.adoptName("Grizzly Bears");

    await page.goto("/collection");
    await expect(
      page.getByRole("heading", { name: "My Collection" })
    ).toBeVisible();

    await page.getByRole("button", { name: "Add Card", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Add to Collection" });
    await dialog
      .getByRole("textbox", { name: "Search for a card…" })
      .fill("Grizzly Bears");
    await dialog
      .getByRole("button", { name: /^Grizzly Bears/ })
      .first()
      .click();
    const added = page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        response.url().endsWith("/api/collection")
    );
    await dialog.getByRole("button", { name: "Add to Collection" }).click();
    expect((await added).ok()).toBe(true);
    await expect(dialog.getByRole("button", { name: "Added!" })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();

    const quantity = quantityOf(page, "Grizzly Bears");
    await expect(quantity).toHaveValue("1");

    // #1348: the saved quantity used to flash and fall back to the old one.
    const increased = quantitySave(page);
    await page
      .getByRole("button", { name: "Increase Grizzly Bears quantity" })
      .click();
    expect((await increased).ok()).toBe(true);
    await expect(quantity).toHaveValue("2");
    await page.reload();
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("2");

    const decreased = quantitySave(page);
    await page
      .getByRole("button", { name: "Decrease Grizzly Bears quantity" })
      .click();
    expect((await decreased).ok()).toBe(true);
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("1");
  });

  test("removes a row and shows the empty collection", async ({
    page,
    seededCollection,
  }) => {
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
    });

    await page.goto("/collection");
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("1");

    const removed = page.waitForResponse(
      (response) =>
        response.request().method() === "DELETE" &&
        response.url().includes("/api/collection/")
    );
    await page
      .getByRole("button", { name: "Remove Grizzly Bears from collection" })
      .click();
    expect((await removed).ok()).toBe(true);
    await expect(quantityOf(page, "Grizzly Bears")).toHaveCount(0);
    await expect(page.getByText("Your collection is empty.")).toBeVisible();
  });

  // I-06, AC-06-04 and AC-06-101: the page used to jump back, or do nothing,
  // without a word. The server is reached again for the retry.
  test("says when a quantity or a removal was not saved, keeps the saved row, and saves on retry", async ({
    page,
    seededCollection,
  }) => {
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
    });
    await page.goto("/collection");
    const quantity = quantityOf(page, "Grizzly Bears");
    await expect(quantity).toHaveValue("1");
    await page.route("**/api/collection/*", (route) =>
      route.fulfill({ status: 500, json: { error: "Failed" } })
    );
    const increase = page.getByRole("button", {
      name: "Increase Grizzly Bears quantity",
    });

    await increase.click();
    await expect(
      page.getByText("The new quantity of Grizzly Bears was not saved.")
    ).toBeVisible();
    await expect(quantity).toHaveValue("1");

    await page
      .getByRole("button", { name: "Remove Grizzly Bears from collection" })
      .click();
    await expect(
      page.getByText("Could not remove Grizzly Bears from your collection.")
    ).toBeVisible();
    await expect(quantity).toHaveValue("1");

    await page.unroute("**/api/collection/*");
    const saved = quantitySave(page);
    await increase.click();
    expect((await saved).ok()).toBe(true);
    await page.reload();
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("2");
  });

  // The server used to send the page of an empty collection, whose Add Card
  // lost any press made before the page's code ran.
  test("offers Add Card only once a press on it is answered", async ({
    page,
  }) => {
    let letCodeThrough = () => {};
    const codeMayPass = new Promise<void>((resolve) => {
      letCodeThrough = resolve;
    });
    await page.route("**/_next/static/**/*.js", async (route) => {
      await codeMayPass;
      await route.continue();
    });
    await page.goto("/collection", { waitUntil: "commit" });
    const addCard = page.getByRole("button", { name: "Add Card", exact: true });

    await expect(page.getByText("Loading collection…").last()).toBeVisible();
    await expect(addCard).toHaveCount(0);

    letCodeThrough();
    await addCard.click();
    await expect(
      page.getByRole("dialog", { name: "Add to Collection" })
    ).toBeVisible();
  });

  // I-06, AC-06-04: the dialog used to say "Added!" and clear its fields.
  test("keeps the choices in the add dialog when the card was not saved, and adds it on retry", async ({
    page,
    seededCollection,
  }) => {
    // Booked before the add, so a failure midway still leaves a clean collection.
    seededCollection.adoptName("Grizzly Bears");
    await page.goto("/collection");
    await page.getByRole("button", { name: "Add Card", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: "Add to Collection" });
    await dialog
      .getByRole("textbox", { name: "Search for a card…" })
      .fill("Grizzly Bears");
    await dialog
      .getByRole("button", { name: /^Grizzly Bears/ })
      .first()
      .click();
    await dialog.getByRole("button", { name: "LP" }).click();
    await page.route("**/api/collection", (route) =>
      route.request().method() === "POST"
        ? route.fulfill({ status: 500, json: { error: "Failed" } })
        : route.fallback()
    );

    await dialog.getByRole("button", { name: "Add to Collection" }).click();
    await expect(dialog.getByRole("alert")).toHaveText(
      "Could not add Grizzly Bears to your collection. Try again."
    );

    await page.unroute("**/api/collection");
    await dialog.getByRole("button", { name: "Add to Collection" }).click();
    await expect(dialog.getByRole("button", { name: "Added!" })).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("1");
    await expect(page.getByText("LP", { exact: true })).toBeVisible();
  });

  // I-26: the preview announces the changes, the confirmation stores them, and
  // the same file imported again finds nothing to do.
  test("imports a collection file after a preview, and finds nothing to import the second time", async ({
    page,
    seededCollection,
  }) => {
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
    });
    // Booked before the import, so a failure midway still leaves a clean collection.
    seededCollection.adoptName("Opt");
    await page.route("https://api.scryfall.com/cards/collection", (route) =>
      route.fulfill({
        json: {
          object: "list",
          not_found: [],
          data: [
            {
              id: "00000000-0000-4000-8000-000000000602",
              name: "Opt",
              set: "xln",
              collector_number: "65",
            },
          ],
        },
      })
    );
    const file = {
      name: "my-cards.csv",
      mimeType: "text/csv",
      buffer: Buffer.from(
        [
          "Name,Quantity,Set code,Collector number,Scryfall ID",
          `Grizzly Bears,3,,,${OWNED_PRINTING_ID}`,
          "Opt,2,xln,65,",
          "Ghost Card,1,zzz,1,",
        ].join("\n")
      ),
    };
    const dialog = page.getByRole("dialog", { name: "Import a collection" });
    const openPreview = async () => {
      await page.getByRole("button", { name: "Import a collection" }).click();
      await dialog.getByLabel("Collection file").setInputFiles(file);
      await expect(dialog.getByText(/^Read as a plain table/)).toBeVisible();
      await dialog.getByRole("button", { name: "Preview" }).click();
    };

    await page.goto("/collection");
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("1");
    await openPreview();
    await expect(dialog.getByText("1 new card")).toBeVisible();
    await expect(dialog.getByText("1 → 3")).toBeVisible();
    await expect(dialog.getByText("1 row left out")).toBeVisible();
    await dialog.getByRole("button", { name: "Import 2 changes" }).click();

    await expect(
      page.getByText("Import finished: 1 new card, 1 count changed.")
    ).toBeVisible();
    await page.reload();
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("3");
    await expect(quantityOf(page, "Opt")).toHaveValue("2");

    await openPreview();
    await expect(
      dialog.getByText("There is nothing to import", { exact: false })
    ).toBeVisible();
  });

  // The page listed the cards by name only, and forgot the layout on a reload.
  test("puts the most valuable cards first, keeps that order after a reload, and shows the foils alone", async ({
    page,
    seededCollection,
  }) => {
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
      quantity: 4,
      price: 0.25,
    });
    await seededCollection.add({
      scryfallId: "00000000-0000-4000-8000-000000000603",
      name: "Sol Ring",
      foil: true,
      price: 2,
    });
    await seededCollection.add({
      scryfallId: "00000000-0000-4000-8000-000000000604",
      name: "Counterspell",
    });
    const quantities = page.getByRole("spinbutton", {
      name: /^Quantity owned for/,
    });
    const listed = () =>
      quantities.evaluateAll((fields) =>
        fields.map((field) =>
          field.getAttribute("aria-label")?.replace("Quantity owned for ", "")
        )
      );

    await page.goto("/collection");
    await expect(quantities).toHaveCount(3);
    expect(await listed()).toEqual([
      "Counterspell",
      "Grizzly Bears",
      "Sol Ring",
    ]);

    const byValue = ["Sol Ring", "Grizzly Bears", "Counterspell"];
    await page
      .getByLabel("Sort by")
      .selectOption("Value of all copies, highest first");
    await expect.poll(listed).toEqual(byValue);
    await page.reload();
    await expect.poll(listed).toEqual(byValue);

    await page.getByLabel("Show", { exact: true }).selectOption("Foil");
    await expect.poll(listed).toEqual(["Sol Ring"]);
    await expect(page.getByText("1 card", { exact: true })).toBeVisible();
  });

  // I-06: a player looks for the cards of one set among all they own.
  test("shows the cards of one set, found by its code, and every set again", async ({
    page,
    seededCollection,
  }, testInfo) => {
    const ofHorizons = "00000000-0000-4000-8000-000000000605";
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
      quantity: 4,
    });
    await seededCollection.add({
      scryfallId: ofHorizons,
      name: "Counterspell",
      quantity: 2,
    });
    // Fixture ids: Scryfall does not know them.
    await page.route("https://api.scryfall.com/cards/collection", (route) =>
      route.fulfill({
        json: {
          object: "list",
          not_found: [],
          data: [
            {
              id: OWNED_PRINTING_ID,
              name: "Grizzly Bears",
              set: "10e",
              set_name: "Tenth Edition",
            },
            {
              id: ofHorizons,
              name: "Counterspell",
              set: "mh2",
              set_name: "Modern Horizons 2",
            },
          ],
        },
      })
    );
    await page.goto("/collection");
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("4");

    await page.getByRole("button", { name: "Set: All sets" }).click();
    const sets = page.getByRole("dialog", { name: "Show one set" });
    await expect(
      sets.getByRole("button", { name: /^Tenth Edition 10E ?4 copies$/ })
    ).toBeVisible();
    await sets.getByRole("textbox", { name: "Set name or code" }).fill("mh2");
    await expect(sets.getByRole("listitem")).toHaveCount(1);
    // The dialog fades in; the picture waits for it.
    await expect(sets).toHaveCSS("opacity", "1");
    await page.screenshot({
      path: testInfo.outputPath("collection-set-list.png"),
    });
    await sets
      .getByRole("button", { name: /^Modern Horizons 2 MH2 ?2 copies$/ })
      .click();

    await expect(sets).toHaveCount(0);
    await expect(quantityOf(page, "Counterspell")).toBeVisible();
    await expect(quantityOf(page, "Grizzly Bears")).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Set: Modern Horizons 2 (MH2)" })
    ).toBeFocused();
    await page.screenshot({
      path: testInfo.outputPath("collection-one-set.png"),
    });

    await page.getByRole("button", { name: "Show every set" }).click();
    await expect(quantityOf(page, "Grizzly Bears")).toBeVisible();
  });

  // I-06, AC-06-05: the total used to read $0.00, as if the card were worth nothing.
  test("shows a dash for the total, and one copy without a price, when the only card owned has none", async ({
    page,
    seededCollection,
  }) => {
    // Seeded with no price, as a printing Scryfall has no US dollar price for.
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
    });

    await page.goto("/collection");
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("1");

    const totalValue = page.getByText("Total Value", { exact: true });
    await expect(totalValue.locator("xpath=..")).toHaveText(
      "Total Value—Price unavailable for 1 copy"
    );
  });

  // I-06, AC-06-111: the subtotal used to read USD 0.00, as if the cards were free.
  test("shows a dash for the acquisition plan's subtotal when no missing card has a price", async ({
    page,
    seededDeck,
  }) => {
    const neverPriced = await seededDeck.create({
      name: "Plan Never Priced",
      cards: fixtureCards(2),
    });
    // The deck filter shows only when the player owns several decks.
    await seededDeck.create({ name: "Plan Second Deck" });

    await page.goto("/collection");
    // The server's HTML holds the button before React listens to it: a press that lands in between
    // opens nothing (GitHub, #2293, 2026-12-23), so press until the panel is open.
    const plan = page.getByRole("button", {
      name: "Acquisition plan",
      exact: true,
    });
    await expect(async () => {
      if ((await plan.getAttribute("aria-expanded")) !== "true") {
        await plan.click();
      }
      await expect(plan).toHaveAttribute("aria-expanded", "true", {
        timeout: 1_000,
      });
    }).toPass();
    // By id: the account keeps decks of other runs, which may share a name.
    await page
      .getByLabel("Deck for acquisition plan")
      .selectOption(neverPriced);

    await expect(
      page.getByText("2 to acquire across 1 deck · Known-price subtotal: —", {
        exact: true,
      })
    ).toBeVisible();
    await expect(
      page.getByText("Price unavailable for 2 copies")
    ).toBeVisible();
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): a list row's
  // Change art and Remove buttons showed on hover only, and Remove was 22 px.
  test("shows a list row's Change art and Remove buttons to the keyboard at 24 px or more", async ({
    page,
    seededCollection,
  }) => {
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
    });

    await page.goto("/collection");
    await expect(quantityOf(page, "Grizzly Bears")).toHaveValue("1");

    for (const action of [
      page.getByRole("button", { name: "Change art for Grizzly Bears" }),
      page.getByRole("button", {
        name: "Remove Grizzly Bears from collection",
      }),
    ]) {
      // Reach the button by keyboard, so that it matches :focus-visible.
      // Back then forward, as Remove is the row's last control.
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

  test("the Collection only search lists owned cards and says when none match", async ({
    page,
    seededCollection,
    seededDeck,
  }) => {
    await seededCollection.add({
      scryfallId: OWNED_PRINTING_ID,
      name: "Grizzly Bears",
    });
    const deckId = await seededDeck.create(COLLECTION_DECK);
    await openDeckInListView(page, deckId);

    await page.getByRole("button", { name: "Show filters" }).click();
    const ownedOnly = page.getByRole("button", { name: "Only cards I own" });
    await ownedOnly.click();
    await expect(ownedOnly).toHaveAttribute("aria-pressed", "true");

    await page.getByTestId("search-input").fill("Grizzly Bears");
    await expect(page.getByText("1 card you own")).toBeVisible();
    await expect(page.getByAltText(/^Grizzly Bears$/i).first()).toBeVisible();

    await page.getByTestId("search-input").fill("Sol Ring");
    await expect(
      page.getByText("None of the cards you own match this search.")
    ).toBeVisible();
  });

  // I-04 accessibility bundle 5 (WCAG 2.2 SC 2.4.7 and 2.5.8): the search
  // grid's "Own" button showed on hover only, so a keyboard user tabbed onto an
  // invisible button, and it was about 21 px tall.
  test("shows a search result's Own button to the keyboard, with the focus ring, at 24 px or more", async ({
    page,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(COLLECTION_DECK);
    await openDeckInListView(page, deckId);

    await page.getByTestId("search-input").fill("lightning bolt");
    // Opacity alone does not hide an element from Playwright, so this waits
    // for the result tile, not for the button to show. The button is named
    // after its card ("Own Lightning Bolt"), so each tile's reads differently.
    const own = page.getByRole("button", { name: /^Own \S/ }).first();
    await expect(own).toBeVisible();

    // Reach the button by keyboard, so that it matches :focus-visible.
    await own.focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");

    await expect(own).toBeFocused();
    await expect(own).toHaveCSS("opacity", "1");
    await expect(own).toHaveCSS("outline-style", "solid");
    await expect(own).toHaveCSS("outline-width", "2px");
    const box = await own.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(24);
    expect(box?.height).toBeGreaterThanOrEqual(24);
  });
});
