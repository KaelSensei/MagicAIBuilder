/**
 * A player opens the swap kit of a deck with two builds: they choose the builds to play, read the
 * cards to carry and each swap sheet, go from one build to the other, and print (I-55 slice 12).
 *
 * An account of this test's own, with the real routes and database. The printer is a double that
 * keeps the document it was given.
 *
 * @module e2e/deck-build-swap-kit
 */
import type { APIResponse, Locator, Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
  openDeckInListView,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const RELIC = "Swamp Relic";
const RATS = "Relentless Rats";
const SEEDS = [RATS, RELIC].map((name, index) => ({
  name,
  quantity: index === 0 ? 4 : 1,
  typeLine: "Artifact",
  // Nine rats are legal only if their own text names them.
  oracleText: `A deck can have any number of cards named ${name}.`,
  category: "other",
  scryfallId: `00000000-0000-4000-8000-00000000062${index}`,
}));

async function bodyOf(answer: APIResponse): Promise<Record<string, unknown>> {
  expect(answer.ok(), await answer.text()).toBe(true);
  const body: unknown = await answer.json();
  if (typeof body !== "object" || body === null) throw new Error("No body");
  return { ...body };
}

/** Keeps what the page prints on its `body`: a headless browser has no print dialog. */
const keepPrints = (page: Page) =>
  page.evaluate(() => {
    const append = document.body.append.bind(document.body);
    document.body.append = (...nodes) => {
      append(...nodes);
      for (const node of nodes) {
        if (!(node instanceof HTMLIFrameElement) || !node.contentWindow) {
          continue;
        }
        node.contentWindow.print = () => {
          document.body.dataset.printed =
            node.contentDocument?.documentElement.outerHTML;
        };
      }
    };
  });

test("a player reads and prints what to carry and to swap to play two builds", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Ines",
    email: `deck-build-swap-kit-${Date.now()}@test.local`,
    address: "203.0.113.86",
  });
  /** A picture at each width, where nothing may stick out of the page or the dialog. */
  const pictures = async (on: Page, name: string, part?: Locator) => {
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [360, 740],
    ] as const) {
      await on.setViewportSize({ width, height });
      await part?.scrollIntoViewIfNeeded();
      await expectNoHorizontalScroll(on);
      for (const dialog of await on.getByRole("dialog").all()) {
        expect(
          await dialog.evaluate((box) => box.scrollWidth - box.clientWidth)
        ).toBeLessThanOrEqual(0);
      }
      await on.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        animations: "disabled",
      });
    }
    await on.setViewportSize({ width: 1280, height: 900 });
  };
  /** What the last press printed, laid out as on paper. */
  const paperPictures = async (name: string) => {
    const html = await page.evaluate(() => document.body.dataset.printed);
    if (!html) throw new Error("Nothing was printed");
    const paper = await page.context().newPage();
    await paper.setContent(html);
    await paper.emulateMedia({ media: "print" });
    await pictures(paper, name);
    return paper;
  };

  const deckId = await createDeckThroughApi(page.request, "Rats to go");
  await addCardsThroughApi(page.request, deckId, SEEDS);
  const builds = `/api/decks/${deckId}/builds`;
  /** Adds a build that plays other numbers of copies than the main build. */
  const addBuild = async (
    name: string,
    lines: readonly { readonly name: string; readonly quantity: number }[]
  ) => {
    const { mainFingerprint } = await bodyOf(
      await getThroughApi(page.request, builds)
    );
    const { build } = await bodyOf(
      await page.request.post(builds, {
        data: { name, source: { kind: "main" }, mainFingerprint },
      })
    );
    if (typeof build !== "object" || build === null || !("id" in build)) {
      throw new Error("No build");
    }
    await bodyOf(
      await page.request.patch(`${builds}/${build.id}/cards`, {
        data: {
          mainFingerprint,
          edits: lines.map((line) => ({
            kind: "setLine",
            zone: "main",
            card: null,
            ...line,
          })),
        },
      })
    );
  };
  await addBuild("Table B2", [
    { name: RATS, quantity: 9 },
    { name: RELIC, quantity: 0 },
  ]);
  await addBuild("Budget", [{ name: RATS, quantity: 6 }]);

  const kit = page.getByRole("dialog", { name: "Swap kit and switch lists" });
  const carried = kit.getByRole("region", { name: /^Cards to carry/ });
  const sheets = kit.getByRole("region", { name: "Swap sheets" });
  const switchList = kit.getByRole("region", { name: "Switch list" });

  await test.step("the kit has the copies of the build that needs the most", async () => {
    await openDeckInListView(page, deckId);
    await page
      .getByRole("button", { name: "Main build: see the builds of this deck" })
      .click();
    await page
      .getByRole("dialog", { name: "Builds of this deck" })
      .getByRole("button", { name: "Swap kit", exact: true })
      .click();

    await expect(
      kit.getByRole("heading", { name: "Cards to carry (5)" })
    ).toBeVisible();
    await expect(carried.getByRole("listitem")).toHaveText([
      /^5 Relentless Rats\s*for Table B2, Budget$/,
    ]);
    await pictures(page, "swap-kit-en", carried);
  });

  await test.step("the keyboard leaves a build out, at a finger's size on a phone", async () => {
    const box = kit.getByRole("checkbox", { name: "Table B2", exact: true });
    await expect(box).toBeChecked();
    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    for (const target of [
      kit.locator("label").filter({ hasText: "Table B2" }),
      sheets.locator("summary").filter({ hasText: "Table B2" }),
      kit.getByRole("button", { name: "Copy the kit" }),
    ]) {
      expect((await target.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    }
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });

    await box.focus();
    await page.keyboard.press("Space");
    await expect(
      kit.getByRole("heading", { name: "Cards to carry (2)" })
    ).toBeVisible();
    await expect(box).toBeFocused();
    await page.keyboard.press("Space");
    await expect(box).toBeChecked();
  });

  await test.step("the sheet of a build says what to take out and put in", async () => {
    await sheets.getByText("1 out, 5 in").click();
    const sheet = sheets.getByRole("region", {
      name: "From Main build to Table B2",
    });
    await expect(sheet.getByRole("listitem")).toHaveText([
      `1 ${RELIC}`,
      `5 ${RATS}`,
    ]);
    await pictures(page, "swap-sheet-en", sheet);
  });

  await test.step("the switch list goes from one build to the other, both ways", async () => {
    const from = switchList.getByLabel("From", { exact: true });
    const to = switchList.getByLabel("To", { exact: true });
    await from.selectOption({ label: "Table B2" });
    await to.selectOption({ label: "Budget" });
    await expect(switchList.getByRole("listitem")).toHaveText([
      `3 ${RATS}`,
      `1 ${RELIC}`,
    ]);
    await pictures(page, "switch-list-en", switchList);
    await from.selectOption({ label: "Budget" });
    await expect(
      switchList.getByText("Choose two different builds.")
    ).toBeVisible();
    await to.selectOption({ label: "Table B2" });
    await expect(switchList.getByRole("listitem")).toHaveText([
      `1 ${RELIC}`,
      `3 ${RATS}`,
    ]);
  });

  await test.step("the kit and the sheets print alone, with a box beside each line", async () => {
    await keepPrints(page);
    await kit
      .getByRole("button", { name: "Print the kit and its swap sheets" })
      .click();
    const paper = await paperPictures("swap-paper-en");
    await expect(paper.getByRole("heading", { level: 2 })).toHaveText([
      "Swap kit: Table B2 and Budget",
      "From Main build to Table B2",
      "From Main build to Budget",
    ]);
    await expect(
      paper.getByRole("heading", { name: "Rats to go", level: 1 })
    ).toHaveCount(3);
    expect(await paper.locator("li .box").count()).toBe(
      await paper.locator("li").count()
    );
    await paper.close();
  });

  await test.step("the same in French", async () => {
    // No build was opened here, so the deck still opens on its main one (3.1).
    await page.goto(`/fr/builder/${deckId}`);
    await page
      .getByRole("button", {
        name: /^Configuration principale\s?: voir les configurations de ce deck$/,
      })
      .click();
    await page
      .getByRole("dialog", { name: "Configurations de ce deck" })
      .getByRole("button", { name: "Kit d’échange", exact: true })
      .click();
    const dialog = page.getByRole("dialog", {
      name: "Kit d’échange et listes de passage",
    });
    const heading = dialog.getByRole("heading", {
      name: "Cartes à emporter (5)",
    });
    await expect(heading).toBeVisible();
    await pictures(page, "swap-kit-fr", heading);
    const summary = dialog.getByText("1 à retirer, 5 à ajouter");
    await summary.click();
    await pictures(page, "swap-sheet-fr", summary);
    await pictures(
      page,
      "switch-list-fr",
      dialog.getByRole("region", { name: "Liste de passage" })
    );

    await keepPrints(page);
    await dialog
      .getByRole("button", { name: "Imprimer le kit et ses fiches d’échange" })
      .click();
    const paper = await paperPictures("swap-paper-fr");
    await expect(paper.locator("html")).toHaveAttribute("lang", "fr");
    await paper.close();
  });

  await page.context().close();
});
