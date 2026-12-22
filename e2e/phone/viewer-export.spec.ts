/**
 * The export dialog of a shared deck on a phone, 360 px wide with a touch
 * screen (I-50 requirement 5.2): a sheet from the bottom edge, as wide as the
 * screen (I-117 requirement 5.1), whose buttons are 44 px high (6.1) and which
 * never makes the page scroll sideways (1.3).
 *
 * @module e2e/phone/viewer-export
 */
import { expect, test } from "../fixtures";
import { shareDeckThroughApi, type DeckSeed } from "../helpers";
import { expectNoHorizontalScroll, openPhonePage } from "./phone-gate";

const TOUCH_TARGET = 44;

/** A long card name, and a card in each zone the notices name. */
const DECK: DeckSeed = {
  name: "Phone Gate Export of a Deck With a Long Name",
  cards: [
    {
      scryfallId: "00000000-0000-4000-8000-000000000651",
      name: "Rograkh, Son of Rohgahh",
      category: "commander",
      isCommander: true,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000652",
      name: "Asmoranomardicadaistinaculdacar",
      category: "creature",
      zone: "sideboard",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000653",
      name: "Mountain",
      typeLine: "Basic Land — Mountain",
      category: "land",
      quantity: 35,
    },
  ],
};

test(
  "the export of a shared deck in French fits a phone",
  { tag: "@phone" },
  async ({ page, request, seededDeck }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    const token = await shareDeckThroughApi(request, deckId);
    await openPhonePage(page, `/fr/share/${token}`);

    const exportButton = page.getByRole("button", {
      name: "Exporter",
      exact: true,
    });
    const target = await exportButton.boundingBox();
    expect(target?.height).toBeGreaterThanOrEqual(TOUCH_TARGET);
    await exportButton.tap();

    const sheet = page.getByRole("dialog", { name: "Options d’export" });
    await expect(
      sheet.getByRole("button", { name: "Copier pour Moxfield" })
    ).toBeEnabled();
    const viewport = page.viewportSize();
    // The sheet slides in: the wait is for where it stops.
    await expect
      .poll(async () => {
        const box = await sheet.boundingBox();
        return box && [box.x, box.width, Math.round(box.y + box.height)];
      })
      .toEqual([0, viewport?.width, viewport?.height]);

    for (const button of await sheet.getByRole("button").all()) {
      const box = await button.boundingBox();
      expect(
        Math.round(box?.height ?? 0),
        await button.innerText()
      ).toBeGreaterThanOrEqual(TOUCH_TARGET);
    }
    await expectNoHorizontalScroll(page);
    await testInfo.attach("export sheet", {
      body: await page.screenshot(),
      contentType: "image/png",
    });
  }
);
