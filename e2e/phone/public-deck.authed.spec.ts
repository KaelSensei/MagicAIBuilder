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
import { expectNoHorizontalScroll, openPhonePage } from "./phone-gate";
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

/**
 * A web address has no space to break at. One in the description, as in every
 * copy of the sample deck, made the page 446 px wide, and what stands at the
 * bottom of the screen, such as this question, fell below it.
 */
test(
  "a long web address keeps the public deck and its delete question on the screen",
  { tag: "@phone" },
  async ({ page, request, seededDeck }, testInfo) => {
    const address = `https://example.com/${"decklist-".repeat(12)}`;
    const deckId = await seedPublishedDeck({ request, seededDeck });
    const described = await request.patch(`/api/decks/${deckId}`, {
      data: {
        description: `## Source\n\n${address}\n\n## Notes ${address}\n\n- ${address}`,
      },
    });
    expect(described.ok(), await described.text()).toBe(true);
    const commented = await request.post(
      `/api/community/decks/${deckId}/comments`,
      { data: { body: address } }
    );
    expect(commented.status(), await commented.text()).toBe(201);

    await openPhonePage(page, `/fr/deck/${deckId}`);
    const remove = page.getByRole("button", { name: "Supprimer", exact: true });
    await remove.scrollIntoViewIfNeeded();
    await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath("long-address.png"),
      fullPage: true,
    });

    await remove.tap();
    const question = page.getByRole("dialog");
    await expect(question).toBeInViewport({ ratio: 1 });
    await expect(
      question.getByRole("button", { name: "Supprimer", exact: true })
    ).toBeInViewport({ ratio: 1 });
    await page.screenshot({ path: testInfo.outputPath("delete-question.png") });
  }
);
