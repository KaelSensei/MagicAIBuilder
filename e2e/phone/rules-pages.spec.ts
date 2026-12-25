/**
 * The controls of the rules pages under a thumb: the main ones, and the links
 * that lead from one rules page to another, are 44 px high on a touch screen
 * (I-117 requirement 6.1). That the pages fit the width is `pages.spec.ts`.
 *
 * @module e2e/phone/rules-pages
 */
import type { Locator } from "@playwright/test";
import { expect, test } from "../fixtures";
import { expectNoHorizontalScroll, openPhonePage } from "./phone-gate";

const TOUCH_TARGET = 44;

/** Asserts each control is at least 44 px high; a failure names the control. */
async function expectTouchHeight(
  controls: Readonly<Record<string, Locator>>
): Promise<void> {
  for (const [name, control] of Object.entries(controls)) {
    const box = await control.boundingBox();
    expect.soft(box?.height, name).toBeGreaterThanOrEqual(TOUCH_TARGET);
  }
}

test(
  "the comprehensive rules are searched and left with a thumb",
  { tag: "@phone" },
  async ({ page }) => {
    await openPhonePage(page, "/rules/comprehensive");
    const main = page.getByRole("main");

    await expectTouchHeight({
      "search field": main.getByRole("textbox", { name: "Search" }),
      "search button": main.getByRole("button", { name: "Search" }),
      "Game Changers tab": main.locator('a[href$="/rules/game-changers"]'),
      "changes tab": main.locator('a[href$="/rules/changes"]'),
    });
  }
);

test(
  "a list is checked and an announcement opened and left with a thumb",
  { tag: "@phone" },
  async ({ page }) => {
    await openPhonePage(page, "/rules/changes");
    await expectTouchHeight({
      "check button": page.getByRole("button", { name: "Check this list" }),
      "announcement link": page.getByRole("link", { name: "February 9, 2026" }),
    });

    await openPhonePage(page, "/rules/changes/2026-02-09");
    await expectTouchHeight({
      "Wizards' link": page.getByRole("link", {
        name: "Wizards' announcement",
      }),
      "link back": page.getByRole("link", { name: "Every announcement" }),
    });
  }
);

test(
  "the French search button stays on one line, inside the page's margin",
  { tag: "@phone" },
  async ({ page }) => {
    await openPhonePage(page, "/fr/rules/comprehensive");
    const main = page.getByRole("main");
    const button = await main
      .getByRole("button", { name: "Rechercher dans les règles" })
      .boundingBox();
    const contents = await main.getByRole("navigation").boundingBox();

    // Two lines of its text and its padding take 56 px.
    expect(button?.height).toBeLessThan(56);
    expect((button?.x ?? 0) + (button?.width ?? 0)).toBeLessThanOrEqual(
      (contents?.x ?? 0) + (contents?.width ?? 0)
    );
  }
);

test(
  // Not in the gate's page list: its capture would pass the 32,767 px a
  // browser can draw.
  "the rules glossary fits a phone",
  { tag: "@phone" },
  async ({ page }) => {
    await openPhonePage(page, "/rules/comprehensive?chapter=glossary");
    await expectNoHorizontalScroll(page);
  }
);
