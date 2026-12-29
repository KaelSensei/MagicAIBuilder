/**
 * "Still stuck? Report a problem" (I-64 slice 9), on the built app and its
 * database: an article leads to the report form, which names it, and the
 * articles that speak of what the player types come beside the form.
 *
 * The matching and the texts have unit tests. This spec proves what only a
 * browser and a build show: the static index arrives, the articles stand beside
 * the form at 1280 px and under the field on a phone, and what is typed leaves
 * the browser in the report alone. It takes pictures at 1280, 390 and 360 px,
 * in English and French.
 *
 * @module e2e/help-still-stuck
 */
import { expect, test } from "./fixtures";
import { suppressOnboarding } from "./helpers";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const TOUCH_TARGET = 44;
const DESKTOP = { width: 1280, height: 900 } as const;
const VIEWPORTS = [
  DESKTOP,
  { width: 390, height: 844 },
  { width: 360, height: 780 },
] as const;

const READERS = [
  {
    locale: "en",
    article: "/help/share-a-deck",
    stillStuck: "Still stuck? Report a problem",
    form: /\/report-problem$/,
    attached: "Help article",
    field: "What went wrong?",
    typed: "I import my deck from Moxfield and the sideboard is lost",
    beside: "These articles may help",
    first: /^Import a deck/,
    firstAddress: "/help/import-a-deck",
    send: "Send the report",
  },
  {
    locale: "fr",
    article: "/fr/help/share-a-deck",
    // A no-break space stands before the question mark.
    stillStuck: /^Toujours un souci\s\? Signaler un problème$/,
    form: /\/fr\/report-problem$/,
    attached: "Article d’aide",
    field: /^Que s’est-il passé\s\?$/,
    typed: "J’importe mon deck depuis Moxfield et la réserve est vide",
    beside: "Ces articles peuvent vous aider",
    first: /^Importer un deck/,
    firstAddress: "/fr/help/import-a-deck",
    send: "Envoyer le rapport",
  },
] as const;

for (const reader of READERS) {
  test(`an article leads to the report form, which names it and suggests others: ${reader.locale}`, async ({
    page,
  }, testInfo) => {
    await suppressOnboarding(page);
    await page.setViewportSize(DESKTOP);
    await page.goto(reader.article);
    await page
      .getByRole("main")
      .getByRole("link", { name: reader.stillStuck })
      .click();
    await expect(page).toHaveURL(reader.form);

    const sent = page.getByRole("definition");
    await expect(
      page.getByRole("term").filter({ hasText: reader.attached })
    ).toBeVisible();
    await expect(sent.filter({ hasText: /^share-a-deck$/ })).toBeVisible();

    // Every address and body the page asks for from the first key on.
    const asked: string[] = [];
    page.on("request", (request) =>
      asked.push(`${request.url()} ${request.postData() ?? ""}`)
    );
    const field = page.getByRole("textbox", { name: reader.field });
    await field.fill(reader.typed);
    const beside = page.getByRole("region", {
      name: reader.beside,
      exact: true,
    });
    await expect(beside).toBeVisible();
    const first = beside.getByRole("link").first();
    await expect(first).toHaveAccessibleName(reader.first);
    await expect(first).toHaveAttribute("href", reader.firstAddress);
    await expect(first).toHaveAttribute("target", "_blank");
    expect(asked.filter((one) => one.includes("Moxfield"))).toEqual([]);

    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await expectNoHorizontalScroll(page);
      await beside.scrollIntoViewIfNeeded();
      const [fieldBox, besideBox] = [
        await field.boundingBox(),
        await beside.boundingBox(),
      ];
      if (!fieldBox || !besideBox) throw new Error("not on screen");
      if (viewport.width === DESKTOP.width) {
        expect(besideBox.x).toBeGreaterThan(fieldBox.x + fieldBox.width);
      } else {
        expect(besideBox.y).toBeGreaterThan(fieldBox.y + fieldBox.height);
      }
      await page.screenshot({
        path: testInfo.outputPath(
          `still-stuck-form-${reader.locale}-${viewport.width}.png`
        ),
        fullPage: true,
        animations: "disabled",
      });
    }
    await setTouchScreen(page, true);
    for (const link of await beside.getByRole("link").all()) {
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(
        TOUCH_TARGET
      );
    }
    await setTouchScreen(page, false);

    // From the field, the keyboard meets the articles in the order they are read.
    await page.setViewportSize(DESKTOP);
    await field.focus();
    await page.keyboard.press("Tab");
    await expect(first).toBeFocused();
  });

  test(`the end of the help pages fits a phone: ${reader.locale}`, async ({
    page,
  }, testInfo) => {
    await suppressOnboarding(page);
    const index = reader.article.replace("/share-a-deck", "");
    for (const [name, path] of [
      ["article", reader.article],
      ["index", index],
    ] as const) {
      await page.goto(path);
      const link = page
        .getByRole("main")
        .getByRole("link", { name: reader.stillStuck });
      for (const viewport of VIEWPORTS) {
        await page.setViewportSize(viewport);
        await expectNoHorizontalScroll(page);
        await link.scrollIntoViewIfNeeded();
        await page.screenshot({
          path: testInfo.outputPath(
            `still-stuck-${name}-${reader.locale}-${viewport.width}.png`
          ),
          animations: "disabled",
        });
      }
      await setTouchScreen(page, true);
      expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(
        TOUCH_TARGET
      );
      await setTouchScreen(page, false);
    }
  });
}

test.describe("the report that names an article", () => {
  // An address of this spec's own: the limiter counts reports by address.
  test.use({ extraHTTPHeaders: { "x-real-ip": "203.0.113.92" } });

  test("is taken by the server", async ({ page }) => {
    const [reader] = READERS;
    await suppressOnboarding(page);
    await page.goto(reader.article);
    await page
      .getByRole("main")
      .getByRole("link", { name: reader.stillStuck, exact: true })
      .click();
    await page
      .getByRole("textbox", { name: reader.field })
      .fill("The article does not say how to stop a link.");

    const answer = page.waitForResponse("**/api/bug-reports");
    await page.getByRole("button", { name: reader.send, exact: true }).click();

    const response = await answer;
    expect(response.request().postDataJSON()).toMatchObject({
      helpArticle: "share-a-deck",
      context: { page: "/help/[slug]" },
    });
    expect(response.status()).toBe(201);
    await expect(
      page.getByRole("heading", { name: "Report received", exact: true })
    ).toBeFocused();
  });
});
