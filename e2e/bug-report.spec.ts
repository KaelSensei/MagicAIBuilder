import { expect, test } from "@playwright/test";
import { suppressOnboarding } from "./helpers";

/**
 * A problem report (I-52 slice 3) on the built app and its database: a visitor
 * opens the form from the landing page's footer, in English and in French,
 * sends it and reads its reference. The gate's test-mode auth bypass lets every
 * page through, so this spec does not prove the page is public;
 * `public-paths.test.ts` does.
 */
const REPORTERS = [
  {
    language: "English",
    landing: "/",
    form: /\/report-problem$/,
    title: "Report a problem",
    description: "What went wrong?",
    send: "Send the report",
    received: "Report received",
  },
  {
    language: "French",
    landing: "/fr",
    form: /\/fr\/report-problem$/,
    title: "Signaler un problème",
    description: "Que s’est-il passé ?",
    send: "Envoyer le rapport",
    received: "Rapport reçu",
  },
] as const;

for (const reporter of REPORTERS) {
  test(`a visitor reports a problem in ${reporter.language} and gets its reference`, async ({
    page,
  }) => {
    await suppressOnboarding(page);
    await page.goto(reporter.landing);
    await page
      .getByRole("contentinfo")
      .getByRole("link", { name: reporter.title })
      .click();

    // The form drops the query string once it has read it.
    await expect(page).toHaveURL(reporter.form);
    const description = page.getByRole("textbox", {
      name: reporter.description,
    });
    await description.fill("The curve is empty. Write to ana@example.org");
    await expect(page.getByRole("definition").nth(1)).toHaveText(
      "The curve is empty. Write to [removed]"
    );

    await page.getByRole("button", { name: reporter.send }).click();

    await expect(
      page.getByRole("heading", { name: reporter.received })
    ).toBeFocused();
    await expect(page.getByText(/[0-9A-Z]{5}-[0-9A-Z]{5}/)).toBeVisible();
  });
}
