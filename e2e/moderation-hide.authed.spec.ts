/**
 * A moderator hides a reported comment: nobody else sees it any more, and its
 * author still does, with the reason (I-38 slice 9). The routes, their rules
 * and the database are the app's own.
 *
 * No route and no seed makes a moderator: the owner sets the flag by hand in
 * the database (`User.isModerator`). This spec does the same to an account it
 * signs up, in the throwaway database of `docker-compose.e2e.yml`, and is
 * skipped anywhere else, so it can never write to a developer's database.
 *
 * @module e2e/moderation-hide.authed
 */
import { PrismaClient } from "@prisma/client";
import { test, expect } from "./fixtures";
import { seedPublicDeck, suppressOnboarding } from "./helpers";
import { newPlayer } from "./new-player";

const NO_COOKIES = { cookies: [], origins: [] };
const COMMENT = "Buy your cards on my site.";
const FACTS = "The comment advertises a shop.";
/** Accounts of this spec's own: `comment-rate-limit` spends the shared one's comments. */
const AUTHOR = {
  name: "Hidden Comment Author",
  email: "hidden-comment-author@test.local",
  address: "203.0.113.38",
};
const MODERATOR = {
  name: "Playwright Moderator",
  email: "playwright-moderator@test.local",
  address: "203.0.113.38",
};

test.skip(
  process.env.E2E_DEVELOPMENT_BUILD !== "1",
  "needs the throwaway database of docker-compose.e2e.yml"
);

test("a moderator hides a reported comment, and only its author still reads it", async ({
  browser,
  playwright,
  baseURL,
}, testInfo) => {
  // Without cookies, the gate's test-mode account acts: it owns the deck and
  // reports the comment.
  const owner = await playwright.request.newContext({
    baseURL,
    storageState: NO_COOKIES,
  });
  const { deckId } = await seedPublicDeck(owner, "hiddencomment");
  const page = await newPlayer(browser, AUTHOR);
  const posted = await page.request.post(
    `/api/community/decks/${deckId}/comments`,
    { data: { body: COMMENT } }
  );
  expect(posted.status(), await posted.text()).toBe(201);
  const { id: commentId }: { id: string } = await posted.json();
  const reported = await owner.post("/api/reports", {
    data: {
      target: { type: "comment", id: commentId },
      reason: "spam",
      explanation: "An advert.",
      goodFaith: true,
    },
  });
  expect(reported.status(), await reported.text()).toBe(201);
  await owner.dispose();

  const moderator = await newPlayer(browser, MODERATOR);
  const database = new PrismaClient();
  await database.user.update({
    where: { email: MODERATOR.email },
    data: { isModerator: true },
  });
  await database.$disconnect();

  await moderator.goto("/moderation/reports");
  const reportedCase = moderator
    .getByRole("listitem")
    .filter({ hasText: COMMENT })
    .filter({ has: moderator.getByRole("button", { name: "Hide" }) });
  await reportedCase.getByRole("button", { name: "Hide" }).click();
  const dialog = moderator.getByRole("dialog", { name: "Hide this comment" });
  await expect(dialog.getByText(COMMENT)).toBeVisible();
  await dialog.getByRole("combobox", { name: "Ground" }).selectOption("rules");
  await dialog.getByRole("textbox", { name: "What did you find?" }).fill(FACTS);
  await moderator.screenshot({
    path: testInfo.outputPath("hide-comment.png"),
    animations: "disabled",
  });
  await dialog.getByRole("button", { name: "Hide it" }).click();
  await expect(dialog).toBeHidden();
  await moderator.close();

  const visitor = await browser.newPage({ baseURL, storageState: NO_COOKIES });
  await suppressOnboarding(visitor);
  const comments = visitor.waitForResponse(
    (response) =>
      response.url().includes(`/decks/${deckId}/comments`) && response.ok()
  );
  await visitor.goto(`/deck/${deckId}`);
  await comments;
  await expect(visitor.getByText(COMMENT)).toHaveCount(0);
  await visitor.close();

  await page.goto(`/deck/${deckId}`);
  await expect(page.getByText(COMMENT)).toBeVisible();
  const notice = page.getByRole("note").filter({
    hasText: "A moderator hid this comment. Only you can see it.",
  });
  await expect(notice.getByText(FACTS)).toBeVisible();
  await expect(notice).toContainText("Ground: against the site’s rules");
  await page.screenshot({
    path: testInfo.outputPath("author-reads-why.png"),
    animations: "disabled",
  });
  await page.close();
});
