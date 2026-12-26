/**
 * The actions of a public deck's page on a phone, for a signed-out visitor.
 *
 * @module e2e/phone/public-deck
 */
import { test } from "../fixtures";
import { seedPublishedDeck } from "./phone-seeds";
import { expectActionsFitAPhone, LOCALE_PREFIXES } from "./public-deck-actions";

for (const prefix of LOCALE_PREFIXES) {
  test(
    `a visitor's actions on ${prefix}/deck/[id] fit a phone`,
    { tag: "@phone" },
    async ({ page, request, seededDeck }, testInfo) => {
      const deckId = await seedPublishedDeck({ request, seededDeck });
      await expectActionsFitAPhone(
        page,
        { deckId, prefix, reader: "visitor" },
        testInfo
      );
    }
  );
}
