import { test, expect, type Locator } from "@playwright/test";
import { openBuilder } from "./helpers";

/**
 * How opaque `control` is drawn: its own computed opacity times every
 * ancestor's, since a parent at opacity 0 hides a child at 1. Playwright's
 * `toBeVisible` ignores opacity, so it cannot see a button hidden this way.
 */
async function drawnOpacity(control: Locator): Promise<number> {
  return control.evaluate((element) => {
    let opacity = 1;
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      opacity *= Number.parseFloat(getComputedStyle(node).opacity);
    }
    return opacity;
  });
}

/**
 * The deck list, seen by a signed-in user.
 *
 * `decks/page.tsx` returns early unless `sessionStatus === "authenticated"`,
 * and the e2e harness bypasses auth **server-side only** — so for the rest of
 * the suite this screen is permanently "Loading…". The flow below was written
 * against it and then marked `test.skip` for that reason, with a comment saying
 * it "needs a real login / storageState". This project supplies one:
 * `auth.setup.ts` signs in through the app's own form and saves the browser
 * state, and everything ending in `.authed.spec.ts` runs against it.
 *
 * Worth naming, because a skipped test is easy to read as a low-value one: the
 * neighbouring `search.spec.ts` assertions navigate through this same list, so
 * they were only ever shallowly green — they passed on the header's New Deck
 * button, never on the list rendering anything.
 */
test.describe("Deck list (signed in)", () => {
  test("a deck created in the builder appears on the deck list", async ({ page }) => {
    await openBuilder(page);

    await page.goto("/decks");

    // Filtered rather than .first(): the account persists across runs on a warm
    // volume, so the newest deck is not reliably the top row.
    const created = page
      .getByTestId("deck-card")
      .filter({ hasText: "New Deck" });
    await expect(created.first()).toBeVisible();
  });

  test("the list renders rather than sitting on its loading branch", async ({ page }) => {
    await page.goto("/decks");

    // The signed-out branch is what the rest of the suite gets. If the saved
    // session ever stops being applied, this is the assertion that says so
    // instead of the flow above timing out on a selector.
    await expect(page.getByRole("button", { name: "User menu" })).toBeVisible();

    // Deliberately not an assertion on any deck: this must hold on a cold
    // database, where the account owns nothing. What it pins is that the page
    // left its loading branch at all - the subtitle reads "Loading…" until the
    // fetch returns, and never returns without a client session.
    await expect(page.getByRole("heading", { name: "My Decks" })).toBeVisible();
    await expect(page.getByText("Loading...", { exact: true })).toHaveCount(0);

    // Visibility assertions alone cannot see a modal: the onboarding backdrop
    // covers the page without hiding anything, which is how it swallowed the
    // clicks in the first run of this file while every visible-element check
    // still passed. This one names the dialog.
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });

  // I-04 slice 15 (WCAG 2.2 SC 2.4.7): the list row hid Duplicate and Delete
  // until a pointer hovered it, so Tab landed on a button drawn at opacity 0.
  // jsdom computes no stylesheet; this is where the opacity is measured.
  test("the list view shows a row's Duplicate button to a keyboard user", async ({ page }) => {
    await openBuilder(page);
    await page.goto("/decks");
    // The pointer stays on the view switch, away from every row, so only
    // keyboard focus can reveal the row's buttons.
    await page.getByRole("button", { name: "List", exact: true }).click();

    const row = page.getByRole("row").filter({ hasText: "New Deck" }).first();
    await row.getByRole("link").first().focus();
    await page.keyboard.press("Tab");

    const duplicate = row.getByRole("button", { name: /^Duplicate / });
    await expect(duplicate).toBeFocused();
    await expect.poll(() => drawnOpacity(duplicate)).toBe(1);
  });

  // I-71 slice 7: the AI wizard's code is not in the page's first load. Here it
  // comes from the build's real chunk, which a unit test never requests.
  test("Build with AI opens the deck wizard on its first step, and Escape closes it", async ({ page }) => {
    await page.goto("/decks");
    // An empty library offers the same action a second time, in its panel.
    await page.getByRole("button", { name: "Build with AI" }).first().click();

    const wizard = page.getByRole("dialog", { name: "AI Deck Builder" });
    await expect(
      wizard.getByRole("heading", { name: "What's your budget?" })
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  });
});
