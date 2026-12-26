/**
 * The preview of a pasted decklist, for the lines it cannot take as written: a name no card bears
 * is listed and left out, a misspelt one is offered as the card it probably means (I-10), and a
 * Commander heading seats nobody in a format without a commander (CR 903.3).
 *
 * The last two read the Scryfall stand-in, whose fuzzy match forgives one letter
 * (`src/test/scryfall-stand-in.ts`).
 *
 * @module e2e/text-import-name-preview
 */
import type { APIRequestContext } from "@playwright/test";
import { z } from "zod";
import { expect, test } from "./fixtures";
import {
  getThroughApi,
  openBuilder,
  openDeckInListView,
  suppressOnboarding,
} from "./helpers";

const SAVED_DECK = z.object({
  format: z.string(),
  cards: z.array(
    z.object({
      name: z.string(),
      quantity: z.number(),
      zone: z.string(),
      isCommander: z.boolean(),
    })
  ),
});

/** The deck as the server holds it, its rows by name. */
async function savedDeck(request: APIRequestContext, deckId: string) {
  const saved = await getThroughApi(request, `/api/decks/${deckId}`);
  expect(saved.ok()).toBe(true);
  const { format, cards } = SAVED_DECK.parse(await saved.json());
  return {
    format,
    rows: cards
      .toSorted((left, right) => left.name.localeCompare(right.name))
      .map(
        ({ quantity, name, zone, isCommander }) =>
          `${quantity} ${name} [${isCommander ? "commander" : zone}]`
      ),
  };
}

test("pasted-list preview warns about unknown cards before import", async ({
  page,
  request,
  seededDeck,
}) => {
  await openBuilder(page);
  const deckId = page.url().split("/").at(-1);
  if (!deckId) throw new Error("Builder did not open a deck");
  // Created through the "New Deck" button, so the fixture only deletes it.
  seededDeck.adopt(deckId);

  await page.route(
    "https://api.scryfall.com/cards/collection",
    async (route) => {
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: JSON.stringify({
          object: "list",
          data: [
            {
              id: "00000000-0000-4000-8000-000000000201",
              name: "Sol Ring",
              cmc: 1,
              type_line: "Artifact",
              color_identity: [],
            },
          ],
          not_found: [{ name: "Definitely Not A Card" }],
        }),
      });
    }
  );

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Import" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog.getByRole("textbox").fill("1 Sol Ring\n1 Definitely Not A Card");
  await dialog.getByRole("button", { name: "Preview decklist" }).click();

  await expect(dialog.getByRole("alert")).toContainText(
    "Definitely Not A Card"
  );
  const before = await getThroughApi(request, `/api/decks/${deckId}`);
  expect(before.ok()).toBe(true);
  const beforeDeck: { cards: readonly unknown[] } = await before.json();
  expect(beforeDeck.cards).toHaveLength(0);

  const added = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      response.url().includes(`/api/decks/${deckId}/cards`)
  );
  await dialog.getByRole("button", { name: "Import this preview" }).click();
  expect((await added).ok()).toBe(true);
  const after = await getThroughApi(request, `/api/decks/${deckId}`);
  expect(after.ok()).toBe(true);
  const afterDeck: { cards: readonly { name: string }[] } = await after.json();
  expect(afterDeck.cards.map((card) => card.name)).toEqual(["Sol Ring"]);
});

test("a misspelt line is offered as the card it means, and one press takes it or gives it back", async ({
  page,
  request,
  seededDeck,
}) => {
  const deckId = await seededDeck.create({ name: "Misspelt", cards: [] });
  await openDeckInListView(page, deckId);

  await page
    .getByRole("banner")
    .getByRole("button", { name: "Import" })
    .click();
  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog
    .getByRole("textbox")
    .fill(
      "1 Counterspell\n1 Definitely Not A Card\nConsidering\n1 Lightnig Bolt"
    );
  await dialog.getByRole("button", { name: "Preview decklist" }).click();

  const offer = dialog.getByRole("button", {
    name: "Lightning Bolt, in place of “Lightnig Bolt”, 1 copy, Maybeboard",
  });
  await expect(offer).toHaveAttribute("aria-pressed", "false");
  await expect(
    dialog.getByText("Main 1 · Sideboard 0 · Maybeboard 0")
  ).toBeVisible();
  await offer.click();
  await expect(
    dialog.getByText("Main 1 · Sideboard 0 · Maybeboard 1")
  ).toBeVisible();
  await offer.click();
  await expect(offer).toHaveAttribute("aria-pressed", "false");
  await offer.click();
  // The name nobody bears stays listed, and gets no offer.
  await expect(dialog.getByRole("alert")).toHaveText(
    "Cards not found in Scryfall (1):Definitely Not A Card"
  );
  await expect(dialog.getByRole("button", { name: /in place of/ })).toHaveCount(
    1
  );

  await dialog.getByRole("button", { name: "Import this preview" }).click();
  await expect(
    dialog.getByText("Successfully imported 2 cards.")
  ).toBeVisible();
  expect((await savedDeck(request, deckId)).rows).toEqual([
    "1 Counterspell [main]",
    "1 Lightning Bolt [maybeboard]",
  ]);
});

test("an import from My Decks creates its deck in the format chosen, where a Commander heading seats nobody", async ({
  page,
  request,
  seededDeck,
}) => {
  await suppressOnboarding(page);
  await page.goto("/decks");
  const importButton = page
    .getByRole("banner")
    .getByRole("button", { name: "Import" });
  // Enabled once the page has hydrated: a format chosen before would be lost.
  await expect(importButton).toBeEnabled();
  await page
    .getByRole("combobox", { name: "New deck format" })
    .selectOption("modern");
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === "POST" &&
      new URL(response.url()).pathname === "/api/decks"
  );
  await importButton.click();

  const dialog = page.getByRole("dialog", { name: "Import Decklist" });
  await dialog
    .getByRole("textbox")
    .fill("Commander\n1 Talrand, Sky Summoner\n\nDeck\n4 Lightning Bolt");
  await dialog.getByRole("button", { name: "Preview decklist" }).click();
  // Confirming is what creates the deck.
  await dialog.getByRole("button", { name: "Import this preview" }).click();
  const { id: deckId } = z
    .object({ id: z.string() })
    .parse(await (await created).json());
  seededDeck.adopt(deckId);
  await expect(
    dialog.getByText("Successfully imported 5 cards.")
  ).toBeVisible();

  expect(await savedDeck(request, deckId)).toEqual({
    format: "modern",
    rows: ["4 Lightning Bolt [main]", "1 Talrand, Sky Summoner [main]"],
  });
});
