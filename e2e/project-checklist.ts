/**
 * The checklist of a deck project in the journey of `deck-projects.spec.ts`: printed and downloaded,
 * filled and blank (I-113 slice 3).
 *
 * @module e2e/project-checklist
 */
import { readFile } from "node:fs/promises";
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect } from "./fixtures";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { keepPrints, openPrinted } from "./printed-paper";
import { setTouchScreen } from "./touch-screen";

const TALRAND = "Talrand, Sky Summoner";

/** A picture at each width, where nothing may stick out of the page. */
export async function pictures(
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

/** The lines of the CSV that a press on `button` saves, without the mark Excel needs. */
async function downloaded(
  page: Page,
  button: Locator,
  fileName: string
): Promise<readonly string[]> {
  const download = page.waitForEvent("download");
  await button.click();
  const file = await download;
  expect(file.suggestedFilename()).toBe(fileName);
  const csv = await readFile(await file.path(), "utf8");
  expect(csv).toMatch(/^\uFEFFColour identity,Letters,/);
  return csv.slice(1).split("\n");
}

/**
 * The checklist of a project of the 32 identities whose blue slot holds "Second blue deck", led by
 * Talrand, and whose colourless slot is skipped.
 */
export async function checkFilledAndBlank(
  page: Page,
  testInfo: TestInfo
): Promise<void> {
  await keepPrints(page);
  const opener = page.getByRole("button", { name: "Checklist", exact: true });
  await opener.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", {
    name: "Checklist of the project",
  });
  const filled = dialog.getByRole("radio", { name: "Filled" });
  const print = dialog.getByRole("button", { name: "Print" });
  const download = dialog.getByRole("button", { name: "Download as CSV" });
  await expect(filled).toBeChecked();
  await pictures(page, testInfo, "project-checklist-en", download);

  await page.setViewportSize({ width: 360, height: 740 });
  await setTouchScreen(page, true);
  for (const target of [
    dialog.locator("label").filter({ hasText: "Blank" }),
    print,
    download,
  ]) {
    expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
  }
  await setTouchScreen(page, false);
  await page.setViewportSize({ width: 1280, height: 900 });

  await print.click();
  const paper = await openPrinted(page);
  await expect(
    paper.getByText("1 of 31 built, 0 planned, 30 empty, 1 skipped")
  ).toBeVisible();
  await expect(
    paper.getByRole("row").filter({ hasText: "Second blue deck" })
  ).toHaveText(/^BuiltBlueUSecond blue deckTalrand, Sky Summoner$/);
  await expect(paper.getByRole("row").nth(1)).toHaveText(
    /^SkippedColourlessC$/
  );
  await pictures(
    paper,
    testInfo,
    "project-paper-filled-en",
    paper.locator("h1")
  );
  await paper.close();

  const filledCsv = await downloaded(
    page,
    download,
    "One-deck-for-each-identity-checklist.csv"
  );
  expect(filledCsv).toHaveLength(33);
  expect(filledCsv).toContain(
    `"Blue","U","Built","Second blue deck","${TALRAND}","",""`
  );
  expect(filledCsv).toContain('"Colourless","C","Skipped","","","",""');

  await filled.focus();
  await page.keyboard.press("ArrowDown");
  await expect(dialog.getByRole("radio", { name: "Blank" })).toBeChecked();
  await print.click();
  const blank = await openPrinted(page);
  await expect(blank.getByRole("row")).toHaveCount(33);
  await expect(blank.locator("td .box")).toHaveCount(32);
  await expect(blank.getByText(/Second blue deck|Talrand|Skipped/)).toHaveCount(
    0
  );
  await pictures(
    blank,
    testInfo,
    "project-paper-blank-en",
    blank.locator("h1")
  );
  // The 32 identities fit one sheet. `/Type /Pages`, the list of the pages, does not count.
  const pdf = await blank.pdf({ format: "A4", preferCSSPageSize: true });
  expect(pdf.toString("latin1").match(/\/Type\s*\/Page\b/g)).toHaveLength(1);
  await blank.close();

  const blankCsv = await downloaded(
    page,
    download,
    "One-deck-for-each-identity-blank-checklist.csv"
  );
  expect(blankCsv).toHaveLength(33);
  expect(blankCsv).toContain('"Blue","U","","","",""');
  await page.keyboard.press("Escape");
  await expect(opener).toBeFocused();
}

/** The same project on paper in French, once Talrand is planned in its blue slot. */
export async function checkFrenchPaper(
  page: Page,
  testInfo: TestInfo
): Promise<void> {
  await keepPrints(page);
  await page
    .getByRole("button", { name: "Liste à cocher", exact: true })
    .click();
  const dialog = page.getByRole("dialog", {
    name: "Liste à cocher du projet",
  });
  const print = dialog.getByRole("button", { name: "Imprimer" });
  await pictures(page, testInfo, "project-checklist-fr", print);
  await print.click();
  const paper = await openPrinted(page);
  await expect(paper.locator("html")).toHaveAttribute("lang", "fr");
  await expect(paper.getByRole("row").filter({ hasText: TALRAND })).toHaveText(
    /^PrévuBleuUTalrand, Sky Summonercounterspells$/
  );
  await pictures(paper, testInfo, "project-paper-fr", paper.locator("h1"));
  await paper.close();
}
