/**
 * The account and language lists of the phone menu, in French at 360 px: each
 * opens inside the window and each entry is a thumb's size (I-117 requirements
 * 2.1 and 6.1). The phone gate opens the menu itself, not the lists in it.
 *
 * @module e2e/phone/account-menu.authed
 */
import { expect, test } from "../fixtures";
import { suppressOnboarding } from "../helpers";

/** The 44 px a control offers a thumb, in CSS px (requirement 6.1). */
const THUMB_SIZE = 44;

test(
  "the phone menu's lists open inside the window",
  { tag: "@phone" },
  async ({ page }) => {
    await suppressOnboarding(page);
    await page.goto("/fr/stats");
    await page.getByRole("button", { name: "Ouvrir le menu" }).tap();

    const lists = [
      {
        opener: page.getByRole("button", { name: "Menu utilisateur" }),
        entry: page.getByRole("link", { name: "Compte", exact: true }),
      },
      {
        opener: page.getByRole("button", { name: "Changer de langue" }),
        entry: page.getByRole("menuitemradio", { name: /English/ }),
      },
    ];
    for (const { opener, entry } of lists) {
      await opener.tap();
      await expect(entry).toBeVisible();
      await expect(entry).toBeInViewport({ ratio: 1 });
      const box = await entry.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(THUMB_SIZE);
      await opener.tap();
    }
  }
);
