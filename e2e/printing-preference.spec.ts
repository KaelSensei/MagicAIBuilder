/**
 * A player reads the site's printing rule, changes it, saves it and finds it
 * again, in French, on a computer and on a phone (I-57 slice 4).
 *
 * An account of this test's own. The preview's answer is fixed here, so the
 * spec does not depend on the day's printings or on Scryfall; the rule itself
 * goes through the real route and database. Captures are saved with the test's
 * results.
 *
 * @module e2e/printing-preference
 */
import { test, expect } from "./fixtures";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;
const NARROW_PHONE = { width: 360, height: 780 } as const;

const PREVIEW = {
  cards: [
    {
      kind: "chosen",
      name: "Sol Ring",
      // No image: the card's place keeps its size and says its name.
      imageUri: "",
      setCode: "fdc",
      setName: "Foundations Commander",
      collectorNumber: "286",
      priceUsd: 1.57,
      treatments: [],
      brokenExclusions: [],
    },
    { kind: "unavailable", name: "Lightning Bolt" },
    { kind: "unavailable", name: "Delighted Halfling" },
  ],
};

test("a player sets their printing rule and finds it again", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Camille",
    email: `printings-${Date.now()}@test.local`,
    address: "203.0.113.57",
  });
  await page.setViewportSize(DESKTOP);
  let isScryfallDown = false;
  await page.route("**/api/printings/preview", (route) =>
    isScryfallDown
      ? route.fulfill({ status: 502 })
      : route.fulfill({ json: PREVIEW })
  );

  // The way in, and what the page claims.
  await page.goto("/fr/settings/account");
  await page.getByRole("link", { name: "Choisir ma règle d’édition" }).click();
  await expect(page).toHaveURL(/\/fr\/settings\/printings$/);
  await expect(
    page.getByRole("heading", {
      name: "Les cartes que vous ajoutez suivent cette règle",
    })
  ).toBeVisible();
  await expect(page.getByText(/celle du site par défaut/)).toBeVisible();
  await expect(
    page.getByText("Foundations Commander (FDC) n° 286")
  ).toBeVisible();

  // By keyboard: the arrow keys go through the orders.
  await page.getByRole("radio", { name: "La plus récente" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(
    page.getByRole("radio", { name: "Celle d’origine" })
  ).toBeChecked();
  await expect(page.getByText(/^L’édition d’origine, sans/)).toBeVisible();

  // The rule is saved even when the preview fails.
  isScryfallDown = true;
  await page.getByRole("checkbox", { name: "The List" }).uncheck();
  await expect(page.getByText(/L’aperçu n’est pas complet/)).toBeVisible();
  await page.getByRole("button", { name: "Enregistrer" }).click();
  await expect(page.getByText("Votre règle est enregistrée.")).toBeVisible();

  isScryfallDown = false;
  await page.reload();
  await expect(
    page.getByText(
      "L’édition d’origine, sans Universes Beyond, Secret Lair ou cartes promotionnelles, mes exemplaires d’abord."
    )
  ).toBeVisible();
  await expect(page.getByText(/celle du site par défaut/)).toBeHidden();
  await expect(page.getByText("1,57 $US")).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath("printings-1280.png"),
    animations: "disabled",
  });

  await page.setViewportSize(PHONE);
  await expectNoHorizontalScroll(page);
  await page.screenshot({
    path: testInfo.outputPath("printings-390.png"),
    animations: "disabled",
  });
  await page.getByRole("heading", { name: "Aperçu" }).scrollIntoViewIfNeeded();
  await page.screenshot({
    path: testInfo.outputPath("printings-preview-390.png"),
    animations: "disabled",
  });

  await page.setViewportSize(NARROW_PHONE);
  await expectNoHorizontalScroll(page);
});
