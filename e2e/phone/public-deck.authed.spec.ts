/**
 * The actions of a public deck's page on a phone, for a signed-in player: on
 * their own deck and on someone else's.
 *
 * @module e2e/phone/public-deck.authed
 */
import { expect, test } from "../fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  deleteDeckThroughApi,
  publishDeckThroughApi,
} from "../helpers";
import { LONG_NAMES_DECK, seedPublishedDeck } from "./phone-seeds";
import { expectActionsFitAPhone, LOCALE_PREFIXES } from "./public-deck-actions";

for (const prefix of LOCALE_PREFIXES) {
  test(
    `the owner's actions on ${prefix}/deck/[id] fit a phone`,
    { tag: "@phone" },
    async ({ page, request, seededDeck }, testInfo) => {
      const deckId = await seedPublishedDeck({ request, seededDeck });
      await expectActionsFitAPhone(
        page,
        { deckId, prefix, reader: "owner" },
        testInfo
      );
    }
  );

  test(
    `another player's actions on ${prefix}/deck/[id] fit a phone`,
    { tag: "@phone" },
    async ({ page, playwright, baseURL }, testInfo) => {
      // Without the session, the API signs its caller in as another account.
      const stranger = await playwright.request.newContext({
        baseURL,
        storageState: { cookies: [], origins: [] },
      });
      const deckId = await createDeckThroughApi(stranger, LONG_NAMES_DECK.name);
      try {
        await addCardsThroughApi(stranger, deckId, LONG_NAMES_DECK.cards ?? []);
        await publishDeckThroughApi(stranger, deckId);
        await expectActionsFitAPhone(
          page,
          { deckId, prefix, reader: "player" },
          testInfo
        );
        await expect(
          page
            .getByRole("button", { name: /^(Save deck|Enregistrer le deck)$/ })
            .first()
        ).toBeEnabled();
      } finally {
        await deleteDeckThroughApi(stranger, deckId);
        await stranger.dispose();
      }
    }
  );
}
