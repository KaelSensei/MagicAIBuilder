/**
 * What a first visit to the builder ran into (test session of 2026-12-26):
 *
 * - the import, bulk edit and proxy dialogs keep their buttons on screen in a low window, and
 *   the wheel scrolls what does not fit;
 * - a second press on a basic land says where its number is set;
 * - the "Commander" search ends once a commander is chosen, so the next card joins the deck, and
 *   Undo brings back the commander a deliberate change replaced;
 * - at 360 px, the playtest and the Moxfield form keep everything inside their margins, and the
 *   search leaves its results the room of a card.
 *
 * All in the guest deck, which needs no account. The Scryfall stand-in answers every lookup.
 *
 * @module e2e/first-visit-builder
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import { suppressOnboarding } from "./helpers";

/** A pasted list with every kind of line the preview has something to say about. */
const LIST_WITH_PROBLEMS = [
  "Commander",
  "1 Talrand, Sky Summoner",
  "Deck",
  "1x Sol Ring (C21) 263",
  "0 Counterspell",
  "12 Island",
  "3 Island",
  "1 Lightnig Bolt",
  "1 Carte Qui Existe Pas",
  "1 Another Unknown Card",
  "1 Solemn Simulacrum (ZZZ) 999",
  "Llanowar Elves",
  "Sideboard",
  "1 Grizzly Bears",
].join("\n");

async function openGuestBuilder(page: Page): Promise<void> {
  await suppressOnboarding(page);
  await page.goto("/builder/guest");
  await expect(page.getByRole("heading", { name: "Guest Deck" })).toBeVisible();
}

/** Types a name in the search panel and waits for that card's result. */
async function searchFor(page: Page, name: string): Promise<void> {
  await page.getByTestId("search-input").fill(name);
  await expect(addToMain(page, name)).toBeVisible();
}

function addToMain(page: Page, name: string) {
  return page.getByRole("button", { name: `Add ${name} to the main deck` });
}

/** The commander's banner above the deck, which no other card has. */
function commander(page: Page, name: string) {
  return page.getByRole("group", { name, exact: true });
}

for (const height of [600, 800]) {
  test.describe(`in a window ${height} px high`, () => {
    test.use({ viewport: { width: 1280, height } });

    test("a long import is confirmed with the mouse", async ({ page }) => {
      await openGuestBuilder(page);
      await page
        .getByRole("banner")
        .getByRole("button", { name: "Import" })
        .click();
      const dialog = page.getByRole("dialog", { name: "Import Decklist" });
      await dialog.getByRole("textbox").fill(LIST_WITH_PROBLEMS);
      await dialog.getByRole("button", { name: "Preview decklist" }).click();

      const confirm = dialog.getByRole("button", {
        name: "Import this preview",
      });
      await expect(confirm).toBeInViewport({ ratio: 1 });
      await expect(
        dialog.getByRole("button", { name: "Cancel" })
      ).toBeInViewport({ ratio: 1 });
      // Nothing of the body shows again below the buttons.
      const [box, button] = [
        await dialog.boundingBox(),
        await confirm.boundingBox(),
      ];
      if (!box || !button) throw new Error("The dialog is not drawn");
      expect(
        box.y + box.height - (button.y + button.height)
      ).toBeLessThanOrEqual(26);

      // The wheel reaches the last thing the preview says, above the buttons.
      const offer = dialog.getByRole("button", { name: /Lightning Bolt/ });
      await dialog.getByRole("heading").hover();
      await page.mouse.wheel(0, 2_000);
      await expect(offer).toBeInViewport({ ratio: 1 });
      // Pressed with the mouse: a button under the footer would fail here.
      await offer.click();
      await confirm.click();
      await expect(dialog.getByText(/Successfully imported/)).toBeVisible();
    });

    test("bulk edit and the proxy sheets keep their buttons on screen", async ({
      page,
    }) => {
      await openGuestBuilder(page);
      await searchFor(page, "Sol Ring");
      await addToMain(page, "Sol Ring").click();

      await page.getByRole("button", { name: "Bulk Edit" }).click();
      const bulkEdit = page.getByRole("dialog");
      await expect(
        bulkEdit.getByRole("button", { name: "Save", exact: true })
      ).toBeInViewport({ ratio: 1 });
      await expect(
        bulkEdit.getByRole("button", { name: "Cancel" })
      ).toBeInViewport({ ratio: 1 });
      // The last line of the body scrolls clear of the footer.
      await bulkEdit.getByRole("heading").hover();
      await page.mouse.wheel(0, 2_000);
      // The wheel's scroll takes a few frames, so the lines are measured until it is done.
      await expect(async () => {
        const count = await bulkEdit.getByText(/^\d+ lines?$/).boundingBox();
        const cancel = await bulkEdit
          .getByRole("button", { name: "Cancel" })
          .boundingBox();
        expect(count && cancel && count.y + count.height <= cancel.y).toBe(
          true
        );
      }).toPass({ timeout: 5_000 });
      await bulkEdit.getByRole("button", { name: "Cancel" }).click();

      await page.getByRole("button", { name: "Export", exact: true }).click();
      await page.getByRole("button", { name: /Export Proxy Sheets/i }).click();
      const proxies = page.getByRole("dialog", { name: "Export Proxy Sheets" });
      await expect(
        proxies.getByRole("button", { name: "Print / Save PDF" })
      ).toBeInViewport({ ratio: 1 });
    });
  });
}

// The refusal is deliberate (`planCardAddition` in src/lib/deck/card-addition.ts).
test("a second press on a basic land says where its number is set", async ({
  page,
}) => {
  await openGuestBuilder(page);
  await searchFor(page, "Island");
  await addToMain(page, "Island").click();
  await expect(page.getByText(/^1 \/ 100/)).toBeVisible();

  await addToMain(page, "Island").click();

  await expect(
    page.getByText(/^Island is already in this deck\./)
  ).toBeVisible();
});

test("the Commander search ends with the pick, and Undo brings back a replaced commander", async ({
  page,
}) => {
  await openGuestBuilder(page);
  const pick = page.getByRole("button", { name: "Commander", exact: true });
  await pick.click();
  await page.getByTestId("search-input").fill("Talrand");
  await page
    .getByRole("button", { name: "Choose Talrand, Sky Summoner as commander" })
    .click();
  await expect(commander(page, "Talrand, Sky Summoner")).toBeVisible();

  // The next legend opens its printings, as any card does, and replaces nobody.
  await searchFor(page, "Gandalf the Grey");
  await addToMain(page, "Gandalf the Grey").click();
  await expect(page.getByText(/^2 \/ 100/)).toBeVisible();
  await expect(commander(page, "Talrand, Sky Summoner")).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(page.getByText(/^1 \/ 100/)).toBeVisible();

  // Another commander is a press away, and one Undo takes it back.
  await pick.click();
  await page
    .getByRole("button", { name: "Choose Gandalf the Grey as commander" })
    .click();
  await expect(commander(page, "Gandalf the Grey")).toBeVisible();
  await page.keyboard.press("Control+z");
  await expect(commander(page, "Talrand, Sky Summoner")).toBeVisible();
  await expect(commander(page, "Gandalf the Grey")).toHaveCount(0);
});

test.describe("on a phone, in French", () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test("the playtest keeps everything inside its margins", async ({ page }) => {
    await suppressOnboarding(page);
    await page.goto("/fr/builder/guest");
    await page.getByRole("button", { name: "Tester", exact: true }).click();
    const playtest = page.getByRole("dialog");
    await playtest
      .getByRole("button", { name: "Piocher la main de départ" })
      .click();
    await expect(
      playtest.getByRole("button", { name: "Tour suivant" })
    ).toBeVisible();

    const cut = await playtest.evaluate((dialog) =>
      Array.from(dialog.querySelectorAll("*")).flatMap((element) => {
        if (!element.checkVisibility()) return [];
        const { right, width } = element.getBoundingClientRect();
        // The page's own margin is 16 px; its full-width frames fill the window.
        const isFrame = width >= window.innerWidth - 1;
        const spills =
          element.matches("button") &&
          element.scrollWidth > element.clientWidth + 1;
        return spills || (!isFrame && right > window.innerWidth - 15)
          ? [`${element.tagName} ${element.textContent}: ${right}`]
          : [];
      })
    );
    expect(cut).toEqual([]);
  });

  test("the search shows a result almost whole, and whole after a scroll", async ({
    page,
  }) => {
    await suppressOnboarding(page);
    await page.goto("/fr/builder/guest");
    await page.getByRole("button", { name: "Recherche", exact: true }).click();
    await page.getByRole("button", { name: "Commandant", exact: true }).click();
    const field = page.getByTestId("search-input");
    await field.fill("Talrand");
    await page
      .getByRole("button", {
        name: "Choisir Talrand, Sky Summoner comme commandant",
      })
      .click();
    // The deck, and its commander, are on another screen of the phone.
    await expect(page.getByText("Aux couleurs du commandant")).toBeVisible();

    await field.fill("Solemn");
    const result = page.getByRole("button", {
      name: "Choisir l’édition de Solemn Simulacrum",
    });
    await expect(result).toBeInViewport({ ratio: 0.75 });

    // The panel scrolls, not the results alone, so the card fits whole.
    await result.evaluate((card) => card.scrollIntoView({ block: "end" }));
    // Whole but for a fraction of a pixel: a panel scrolls by whole pixels, and the card's top
    // may stand between two.
    await expect(result).toBeInViewport({ ratio: 0.999 });
  });

  test("the Moxfield form shows the whole username", async ({ page }) => {
    await suppressOnboarding(page);
    await page.goto("/fr/builder/guest");
    const importList = page.getByRole("button", {
      name: "Importer",
      exact: true,
    });
    // A press before React has taken over the page's buttons is lost, so it is made again.
    await expect(async () => {
      if (!(await importList.isVisible())) {
        await page.getByRole("button", { name: "Ouvrir le menu" }).click();
      }
      await expect(importList).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 15_000 });
    await importList.click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Depuis une URL" }).click();

    const username = dialog.locator("#moxfield-username");
    await username.fill("un_nom_de_joueur");

    const [shown, needed] = await username.evaluate((field) => [
      field.clientWidth,
      field.scrollWidth,
    ]);
    expect(needed).toBeLessThanOrEqual(shown);
    await expect(
      dialog.getByRole("button", { name: "Charger les decks" })
    ).toBeInViewport({ ratio: 1 });
  });
});
