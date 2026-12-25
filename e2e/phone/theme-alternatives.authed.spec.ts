/**
 * On-theme alternatives on a phone (I-102 slice 4, I-117 requirements 1.3 and
 * 6.1): the query, the cards and their buttons fit 360 px, and each new control
 * is 44 px both ways.
 *
 * @module e2e/phone/theme-alternatives.authed
 */
import { expect, test } from "../fixtures";
import { suppressOnboarding, waitForBuilder } from "../helpers";
import {
  answerAlternatives,
  DRAGON_DECK,
  expectPanelFits,
} from "../theme-alternatives";
import { expectNoHorizontalScroll } from "./phone-gate";

const TOUCH_TARGET = 44;

test(
  "a phone player finds and adds an on-theme card, in French",
  { tag: "@phone" },
  async ({ page, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(DRAGON_DECK);
    await answerAlternatives(page);
    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await page.goto(`/fr/builder/${deckId}`);
    await page.getByRole("button", { name: "Stats", exact: true }).tap();

    await page.getByRole("button", { name: "Thème", exact: true }).tap();
    await page
      .getByRole("textbox", { name: "Valeur du critère 1" })
      .fill("Dragon");
    const opener = page.getByRole("button", {
      name: "Trouver des cartes du thème pour remplacer Arcane Signet",
    });
    await opener.tap();
    const run = page.getByRole("button", { name: "Lancer cette requête" });
    await expect(run).toBeVisible();
    await expectNoHorizontalScroll(page);
    for (const control of [opener, run]) {
      const box = await control.boundingBox();
      expect.soft(box?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
    }
    await page.screenshot({
      path: testInfo.outputPath("theme-alternatives-query-360.png"),
    });
    await run.tap();

    const list = page.getByRole("list", {
      name: "Cartes du thème pour remplacer Arcane Signet",
    });
    await list.getByRole("button", { name: "Ajouter Three Tree Mascot" }).tap();
    await expect(
      list.getByRole("button", { name: "Annuler l’ajout de Three Tree Mascot" })
    ).toBeVisible();

    await expectNoHorizontalScroll(page);
    for (const button of await list.getByRole("button").all()) {
      const label = await button.getAttribute("aria-label");
      const box = await button.boundingBox();
      expect
        .soft(box?.height, `${label}: height`)
        .toBeGreaterThanOrEqual(TOUCH_TARGET);
      expect
        .soft(box?.width, `${label}: width`)
        .toBeGreaterThanOrEqual(TOUCH_TARGET);
      expect
        .soft((box?.x ?? 0) + (box?.width ?? 0), `${label}: right edge`)
        .toBeLessThanOrEqual(360);
    }
    await expectPanelFits(list);
    await list.evaluate((cards) => cards.scrollIntoView({ block: "center" }));
    await page.screenshot({
      path: testInfo.outputPath("theme-alternatives-360.png"),
    });
  }
);
