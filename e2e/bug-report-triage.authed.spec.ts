/**
 * A player reports a problem, a moderator answers it and links a public GitHub
 * issue, and the player reads both in Account → My reports, where another
 * player finds nothing (I-52 slice 5). The routes, their rules and the database
 * are the app's own. GitHub is never opened: the spec reads the link's address.
 *
 * No route and no seed makes a moderator, so this spec sets the flag on an
 * account it signs up, in the throwaway database of `docker-compose.e2e.yml`,
 * and is skipped anywhere else, as `moderation-hide.authed.spec.ts` is.
 *
 * @module e2e/bug-report-triage.authed
 */
import { PrismaClient } from "@prisma/client";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { test, expect } from "./fixtures";
import { newPlayer } from "./new-player";

const PROBLEM = "The mana curve of my deck is empty since this morning.";
const ANSWER = "The curve forgot your lands. It is repaired, thank you!";
const ISSUE = "https://github.com/KaelSensei/MagicAIBuilder/issues/42";
const ADDRESS = "203.0.113.52";
const REPORTER = {
  name: "Problem Reporter",
  email: "problem-reporter@test.local",
  address: ADDRESS,
};
const NEIGHBOUR = {
  name: "Problem Neighbour",
  email: "problem-neighbour@test.local",
  address: ADDRESS,
};
const MODERATOR = {
  name: "Problem Moderator",
  email: "problem-moderator@test.local",
  address: ADDRESS,
};
const WIDTHS = [
  { name: "phone", width: 390, height: 844 },
  { name: "desktop", width: 1280, height: 900 },
] as const;

test.skip(
  process.env.E2E_DEVELOPMENT_BUILD !== "1",
  "needs the throwaway database of docker-compose.e2e.yml"
);

/** Pictures the page at both widths, and checks that nothing overflows sideways. */
async function picture(
  page: Page,
  testInfo: TestInfo,
  name: string
): Promise<void> {
  for (const { name: device, ...viewport } of WIDTHS) {
    await page.setViewportSize(viewport);
    const overflow = await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth
    );
    expect(overflow, `${name} at ${viewport.width} px`).toBeLessThanOrEqual(0);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${device}.png`),
      animations: "disabled",
    });
  }
}

/** A dialog that has finished opening: `Modal` fades and scales it in. */
async function opened(dialog: Locator): Promise<Locator> {
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveCSS("opacity", "1");
  await expect(dialog).toHaveCSS("transform", "none");
  return dialog;
}

test("a player follows the problem they reported, and reads the answer", async ({
  browser,
}, testInfo) => {
  const player = await newPlayer(browser, REPORTER);
  await player.goto("/report-problem");
  await player.getByRole("textbox", { name: "What went wrong?" }).fill(PROBLEM);
  await player.getByRole("button", { name: "Send the report" }).click();
  await player.getByRole("link", { name: "See my reports" }).click();
  await expect(player).toHaveURL(/\/settings\/my-reports$/);
  const mine = player.getByRole("article").filter({ hasText: PROBLEM });
  await expect(mine.getByRole("heading", { name: "Received" })).toBeVisible();

  const moderator = await newPlayer(browser, MODERATOR);
  const database = new PrismaClient();
  await database.user.update({
    where: { email: MODERATOR.email },
    data: { isModerator: true },
  });
  await database.$disconnect();

  await moderator.goto("/moderation/bug-reports");
  const report = moderator.getByRole("article").filter({ hasText: PROBLEM });
  await report.getByRole("button", { name: "Follow on GitHub" }).click();
  const issue = await opened(
    moderator.getByRole("dialog", { name: /^GitHub issue for report/ })
  );
  await expect(issue.getByText(/This GitHub project is public/)).toBeVisible();
  await issue.getByRole("textbox", { name: "Title" }).fill("Empty curve");
  await issue
    .getByRole("textbox", { name: "Summary, in your own words" })
    .fill("The curve shows no bar.");
  const link = issue.getByRole("link", { name: /Open GitHub with this text/ });
  await expect(link).toHaveAttribute(
    "href",
    "https://github.com/KaelSensei/MagicAIBuilder/issues/new?title=Empty+curve&body=The+curve+shows+no+bar."
  );
  await issue
    .getByRole("textbox", { name: "Address of the issue" })
    .fill(ISSUE);
  await picture(moderator, testInfo, "issue-dialog");
  await issue.getByRole("button", { name: "Save" }).click();
  await expect(issue).toBeHidden();
  await expect(report.getByRole("link", { name: "#42" })).toBeVisible();

  await report
    .getByRole("button", { name: "Change the state or answer" })
    .click();
  const triage = await opened(
    moderator.getByRole("dialog", { name: /^State of report/ })
  );
  await triage.getByRole("combobox", { name: "State" }).selectOption("fixed");
  await triage
    .getByRole("textbox", { name: /^Answer to the sender/ })
    .fill(ANSWER);
  await picture(moderator, testInfo, "triage-dialog");
  await triage.getByRole("button", { name: "Save" }).click();
  await expect(
    moderator.getByText(/is saved\. Its state: Done\./)
  ).toBeFocused();
  // Done with: it left the reports to handle.
  await expect(report).toHaveCount(0);
  await moderator.getByRole("link", { name: "Closed" }).click();
  await expect(report.getByText(ANSWER)).toBeVisible();
  await picture(moderator, testInfo, "closed-reports");
  await moderator.close();

  await player.reload();
  await expect(mine.getByRole("heading", { name: "Done" })).toBeVisible();
  await expect(mine.getByText(ANSWER)).toBeVisible();
  await expect(
    mine.getByRole("link", { name: /Follow the work on GitHub/ })
  ).toHaveAttribute("href", ISSUE);
  await expect(player.getByRole("main")).not.toContainText(MODERATOR.name);
  await picture(player, testInfo, "my-reports");
  await player.goto("/fr/settings/my-reports");
  await expect(mine.getByRole("heading", { name: "Fait" })).toBeVisible();
  await picture(player, testInfo, "my-reports-french");
  await player.close();

  const neighbour = await newPlayer(browser, NEIGHBOUR);
  await neighbour.goto("/settings/my-reports");
  await expect(
    neighbour.getByText(/^You have not sent a report from this account\./)
  ).toBeVisible();
  await expect(neighbour.getByText(PROBLEM)).toHaveCount(0);
  await neighbour.close();
});
