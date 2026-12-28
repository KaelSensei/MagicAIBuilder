/**
 * A player pastes a list into their wanted list, sees what it would add before anything is saved,
 * and takes the whole list out as text (I-56 slice 1, requirement 1.6).
 *
 * One account of this test's own, with the real routes and database. The Scryfall stand-in holds two
 * printings of Grizzly Bears: The Zeta Set and Tenth Edition (10E) no. 268.
 *
 * @module e2e/wanted-list-text
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const BEARS = "Grizzly Bears";
const EXACT_BEARS = `2 ${BEARS} (10E) 268 *F*`;

/** A picture at each width, where nothing may stick out of the page. */
async function pictures(
  page: Page,
  testInfo: TestInfo,
  name: string,
  part: Locator
): Promise<void> {
  for (const [width, height] of [
    [1280, 900],
    [390, 844],
    [360, 740],
  ] as const) {
    await page.setViewportSize({ width, height });
    await part.scrollIntoViewIfNeeded();
    await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${width}.png`),
      animations: "disabled",
    });
  }
  await page.setViewportSize({ width: 1280, height: 900 });
}

test("a player pastes a list of wanted cards and takes it out as text", async ({
  browser,
}, testInfo) => {
  test.slow();
  const page = await newPlayer(browser, {
    name: "Petra",
    email: `wanted-text-${Date.now()}@test.local`,
    address: "203.0.113.97",
  });
  await forwardScryfallToStandIn(page.context());
  const names = page
    .getByRole("main")
    .getByRole("listitem")
    .getByRole("heading", { level: 2 });
  const dialog = page.getByRole("dialog", { name: "Paste a list" });
  const field = dialog.getByRole("textbox", {
    name: "Your list, one card per line",
  });

  await test.step("a paste says what it would add, and which line it leaves out", async () => {
    await page.goto("/en/collection/wanted");
    await page.getByRole("button", { name: "Paste a list" }).click();
    await field.fill(`${EXACT_BEARS}\n1 ${BEARS}\n1 Grizly Baers`);
    await pictures(
      page,
      testInfo,
      "wanted-paste-text-en",
      dialog.getByRole("button", { name: "Check the list" })
    );
    await dialog.getByRole("button", { name: "Check the list" }).click();

    await expect(
      dialog.getByRole("heading", { name: "2 cards to add" })
    ).toBeFocused();
    await expect(
      dialog.getByText("2 copies · Only Tenth Edition, no. 268 · Foil")
    ).toBeVisible();
    await expect(dialog.getByText("Line 3: 1 Grizly Baers")).toBeVisible();
    await expect(names).toHaveCount(0);
    await pictures(
      page,
      testInfo,
      "wanted-paste-preview-en",
      dialog.getByRole("button", { name: "Add 2 cards" })
    );
  });

  await test.step("they confirm, and find both cards on the list after a reload", async () => {
    await dialog.getByRole("button", { name: "Add 2 cards" }).click();
    const done = dialog.getByRole("heading", {
      name: "2 cards are now on your wanted list.",
    });
    await expect(done).toBeFocused();
    await pictures(page, testInfo, "wanted-paste-done-en", done);
    await dialog.getByRole("button", { name: "Close", exact: true }).click();
    await expect(names).toHaveText([BEARS, BEARS]);
    await page.reload();
    await expect(names).toHaveText([BEARS, BEARS]);
    await expect(
      page.getByRole("main").getByRole("listitem").first()
    ).toContainText("Only Tenth Edition, no. 268");
  });

  await test.step("the whole list comes out as text, with what the text cannot say", async () => {
    await page.getByRole("button", { name: "Copy or download" }).click();
    const text = page.getByRole("dialog", {
      name: "Your wanted list as text",
    });
    await expect(text.getByRole("textbox")).toHaveValue(
      `${EXACT_BEARS}\n1 ${BEARS}`
    );
    const note = text.getByText(/cannot say the language, the condition/);
    await expect(note).toBeVisible();
    await pictures(page, testInfo, "wanted-export-en", note);

    const download = page.waitForEvent("download");
    await text.getByRole("button", { name: "Download" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe("wanted-list.txt");
    expect(await readFile(await file.path(), "utf8")).toBe(
      `${EXACT_BEARS}\n1 ${BEARS}`
    );
    await page.keyboard.press("Escape");
  });

  await test.step("pasted again, in French, it adds nothing", async () => {
    await page.goto("/fr/collection/wanted");
    await page.getByRole("button", { name: "Coller une liste" }).click();
    const collage = page.getByRole("dialog", { name: "Coller une liste" });
    await collage
      .getByRole("textbox", { name: "Votre liste, une carte par ligne" })
      .fill(`${EXACT_BEARS}\n1 ${BEARS}`);
    await collage.getByRole("button", { name: "Vérifier la liste" }).click();
    await expect(
      collage.getByRole("heading", { name: "Rien à ajouter" })
    ).toBeFocused();
    const held = collage.getByRole("heading", {
      name: "2 cartes déjà dans votre liste",
    });
    await expect(held).toBeVisible();
    await pictures(page, testInfo, "wanted-paste-preview-fr", held);
  });

  await page.context().close();
});
