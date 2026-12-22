/**
 * A player who comments too fast is told so in their language and keeps the comment they typed
 * (I-38 requirement 5.3). The route and its limit are the app's own.
 *
 * It spends the signed-in account's comments for one minute: no other spec comments as it.
 *
 * @module e2e/comment-rate-limit
 */
import { test, expect } from "./fixtures";
import { publishDeckThroughApi, suppressOnboarding } from "./helpers";

/** What `community/decks/[id]/comments` declares in `src/lib/api/route-limits.ts`. */
const COMMENTS_PER_MINUTE = 10;

test("says the comments come too fast and keeps the one being typed", async ({
  page,
  seededDeck,
}, testInfo) => {
  const deckId = await seededDeck.create({ name: "Busy Discussion" });
  await publishDeckThroughApi(page.request, deckId);
  const sent = await Promise.all(
    Array.from({ length: COMMENTS_PER_MINUTE }, (_, index) =>
      page.request.post(`/api/community/decks/${deckId}/comments`, {
        data: { body: `Commentaire ${index + 1}` },
      })
    )
  );
  expect(sent.map((response) => response.status())).toEqual(
    sent.map(() => 201)
  );

  await suppressOnboarding(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/fr/deck/${deckId}`);
  const box = page.getByRole("textbox", { name: "Votre commentaire" });
  await box.fill("Et Cyclonic Rift ?");
  await page.getByRole("button", { name: "Publier" }).click();

  await expect
    .soft(page.getByRole("alert").filter({ hasText: /minute/ }))
    .toHaveText(
      "Trop d’actions en peu de temps. Attendez une minute, puis réessayez."
    );
  await expect.soft(box).toHaveValue("Et Cyclonic Rift ?");
  await box.scrollIntoViewIfNeeded();
  await page.screenshot({
    path: testInfo.outputPath("comment-refused-390.png"),
    animations: "disabled",
  });
});
