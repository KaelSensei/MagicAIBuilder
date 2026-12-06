import { test, expect } from "@playwright/test";
import { openBuilder } from "./helpers";

test.describe("Deck Builder Flow", () => {
  // The signed-in deck-list flow that used to sit here as a permanent
  // test.skip now lives in deck-list.authed.spec.ts, which runs against a
  // saved session from auth.setup.ts.

  test("builder shows 3-panel layout", async ({ page }) => {
    await openBuilder(page);

    // Search panel — has search input
    await expect(page.getByTestId("search-input")).toBeVisible();

    // Deck editor panel — commander filter control is present.
    // `exact` is required: without it `name` matches as a substring, so once
    // the search panel has loaded its default results this also picks up
    // "Commander's Sphere" and its "Add …" button — three elements, strict
    // mode violation. It only ever passed because the assertion used to run
    // before those cards rendered.
    await expect(
      page.getByRole("button", { name: "Commander", exact: true })
    ).toBeVisible();

    // Stats panel — has the bracket badge, labelled "estimated" (I-77 1.2)
    // Exact: the details panel's path list says "Estimated bracket of this
    // list", which a substring match would find first.
    await expect(
      page.getByText("Estimated bracket", { exact: true })
    ).toBeVisible();
  });

  test("deck shows 0/100 initially", async ({ page }) => {
    await openBuilder(page);

    // Should show card count (rendered as "0 / 100" with spaces)
    await expect(page.getByText(/\/\s*100/).first()).toBeVisible();
  });

  test("mana curve section is present in stats", async ({ page }) => {
    await openBuilder(page);

    await expect(page.getByText("Mana Curve").first()).toBeVisible();
  });

  // I-77 slice 2: the bracket badge opens the audit of its estimate in one
  // action, and focus goes back to the badge's button when it closes.
  test("bracket badge opens the estimate's audit", async ({ page }) => {
    await openBuilder(page);

    const open = page.getByRole("button", { name: "How is this estimated?" });
    await open.click();
    const audit = page.getByRole("dialog", { name: "Bracket estimate audit" });
    await expect(
      audit.getByRole("heading", { name: "Official floors" })
    ).toBeVisible();

    await page.keyboard.press("Escape");
    await expect(audit).toBeHidden();
    await expect(open).toBeFocused();
  });

  test("game changers badge is present", async ({ page }) => {
    await openBuilder(page);

    await expect(page.getByText(/Game Changers/).first()).toBeVisible();
  });

  test("back navigation returns to home", async ({ page }) => {
    await openBuilder(page);

    // Target the back arrow by its accessible name. `a[href$="/decks"]` also
    // matches the header's "My Decks" nav link, which comes first in DOM order,
    // so `.first()` clicked that instead — this test never exercised the back
    // arrow it is named after.
    await page.getByRole("link", { name: "Back to my decks" }).click();
    await expect(page).toHaveURL(/\/decks$/);
    await expect(page.getByRole("heading", { name: "My Decks" })).toBeVisible();
  });
});
