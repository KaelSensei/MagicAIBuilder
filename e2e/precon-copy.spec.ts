/**
 * A precon opened as one's own deck, without an account, and what the player
 * changed in it (I-17 slice 2).
 *
 * The Scryfall stand-in answers the cards of Calling All Angels from the
 * committed list, with no rules text, cost or price: the journeys prove which
 * cards the page, the copy and the comparison hold, not what they are.
 *
 * @module e2e/precon-copy
 */
import { expect, test } from "./fixtures";
import {
  deckCardRow,
  showDeckAs,
  suppressOnboarding,
  visibleText,
} from "./helpers";

const DECK = "Calling All Angels";
const PAGE = "/precons/fdc-calling-all-angels";
const TAKEN_OUT = "Always Watching";
/** A colourless card the stand-in's search knows and the sealed list lacks. */
const ADDED = "Solemn Simulacrum";

test("a visitor goes from the catalogue to a deck, opens it as their own, swaps a card and sees the swap", async ({
  page,
}) => {
  await suppressOnboarding(page);
  await page.goto("/precons");
  await page
    .getByRole("link", { name: `See the full list: ${DECK}` })
    .press("Enter");

  await expect(page).toHaveURL(PAGE);
  await expect(page).toHaveTitle(/Calling All Angels: the full card list/);
  await expect(
    page.getByRole("heading", { level: 1, name: DECK })
  ).toBeVisible();
  await expect(page.getByText("Led by Giada, Font of Hope")).toBeVisible();
  await expect(page.getByText(TAKEN_OUT, { exact: true })).toBeVisible();

  await page
    .getByRole("button", { name: "Open as my own deck" })
    .press("Enter");
  await expect(page).toHaveURL(/\/builder\/guest$/);
  await expect(
    page.getByRole("heading", { name: DECK, exact: true })
  ).toBeVisible();
  await expect(visibleText(page, /^100\s*\/\s*100/).first()).toBeVisible();

  await showDeckAs(page, "list");
  await deckCardRow(page, TAKEN_OUT).click();
  await expect(visibleText(page, /^99\s*\/\s*100/).first()).toBeVisible();
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: "Quick add" });
  await palette.getByRole("combobox", { name: "Quick add" }).fill(ADDED);
  await expect(
    palette.getByRole("option", { name: new RegExp(ADDED) })
  ).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(visibleText(page, /^100\s*\/\s*100/).first()).toBeVisible();

  await page.goto(PAGE);
  const changes = page.getByRole("region", { name: "What I changed" });
  await changes
    .getByRole("button", { name: "Compare with the sealed list" })
    .press("Enter");

  await expect(
    changes
      .getByRole("region", { name: `Changes in ${DECK}` })
      .getByRole("listitem")
  ).toHaveText([`${TAKEN_OUT}×1`, `${ADDED}×1`]);
});

test("a deck's page names its canonical address, and the sitemap lists it", async ({
  page,
  request,
}) => {
  await page.goto(`/fr${PAGE}`);

  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    new RegExp(`/fr${PAGE}$`)
  );
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    `${PAGE}</loc>`
  );
});

test("a deck the catalogue does not hold is not found, with no detour through sign-in", async ({
  page,
}) => {
  const response = await page.goto("/fr/precons/no-such-deck");

  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/fr\/precons\/no-such-deck$/);
});
