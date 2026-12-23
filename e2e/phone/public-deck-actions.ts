/**
 * The actions of a public deck's page on a phone, its row of buttons and the
 * quiet links under it: inside the screen in both locales (I-117 requirement
 * 1.3), every target 44 px (6.1).
 *
 * @module e2e/phone/public-deck-actions
 */
import type { Page, TestInfo } from "@playwright/test";
import { expect } from "../fixtures";
import { expectNoHorizontalScroll, openPhonePage } from "./phone-gate";

const TOUCH_TARGET = 44;

/** The smallest common Android width, and the iPhone's. */
const PHONE_WIDTHS = [360, 390] as const;

/** The buttons' accessible names, by the prefix of their locale's addresses. */
const ACTIONS = {
  "": ["Fork deck", "Save deck", "Share deck", "Print guide"],
  "/fr": [
    "Dupliquer le deck",
    "Enregistrer le deck",
    "Partager le deck",
    "Imprimer le guide",
  ],
} as const;

/** Who opens the page: the quiet links differ. */
export type PublicDeckReader = "visitor" | "owner" | "player";

/**
 * The quiet links each reader has. Another player's second "Save" shares its
 * name with the button above in English, so its component test holds it.
 */
const QUIET_LINKS = {
  "": {
    visitor: ["Copy link"],
    owner: ["Edit", "Copy link"],
    player: ["Copy link", "Report deck"],
  },
  "/fr": {
    visitor: ["Copier le lien"],
    owner: ["Modifier", "Copier le lien"],
    player: ["Copier le lien", "Signaler le deck"],
  },
} as const satisfies Record<
  string,
  Record<PublicDeckReader, readonly string[]>
>;

/** The page to check: which deck, in which locale, for whom. */
interface PublicDeckVisit {
  readonly deckId: string;
  readonly prefix: (typeof LOCALE_PREFIXES)[number];
  readonly reader: PublicDeckReader;
}

/** The locales the check runs in, as address prefixes. */
export const LOCALE_PREFIXES = ["", "/fr"] as const;

/** Opens the deck at each phone width and measures its actions. */
export async function expectActionsFitAPhone(
  page: Page,
  { deckId, prefix, reader }: PublicDeckVisit,
  testInfo: TestInfo
): Promise<void> {
  await openPhonePage(page, `${prefix}/deck/${deckId}`);
  for (const width of PHONE_WIDTHS) {
    await page.setViewportSize({ width, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath(`public-deck-${width}.png`),
    });
    for (const name of [...ACTIONS[prefix], ...QUIET_LINKS[prefix][reader]]) {
      const box = await page
        .getByRole("button", { name, exact: true })
        .or(page.getByRole("link", { name, exact: true }))
        .first()
        .boundingBox();
      const label = `"${name}" at ${width} px`;
      const right = (box?.x ?? Number.POSITIVE_INFINITY) + (box?.width ?? 0);
      expect.soft(right, `${label}: right edge`).toBeLessThanOrEqual(width);
      expect
        .soft(box?.height, `${label}: height`)
        .toBeGreaterThanOrEqual(TOUCH_TARGET);
      expect
        .soft(box?.width, `${label}: width`)
        .toBeGreaterThanOrEqual(TOUCH_TARGET);
    }
    await expectNoHorizontalScroll(page);
  }
}
