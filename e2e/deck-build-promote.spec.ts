/**
 * A player gives one change of a Bracket 2 build to the main build after seeing what it does to
 * their other build, takes it back, makes the build the main one, then restores the version kept
 * and sees first what that does to the builds (I-55 slice 7).
 *
 * An account of this test's own, with the real routes and database. The browser's reads of
 * printings are answered here.
 *
 * @module e2e/deck-build-promote
 */
import type { APIResponse, Page } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const SEEDS = [
  { name: "Forest", quantity: 6 },
  { name: "Island", quantity: 6 },
  { name: "Swamp", quantity: 2 },
].map((card, index) => ({
  ...card,
  typeLine: `Basic Land — ${card.name}`,
  category: "land",
  scryfallId: `00000000-0000-4000-8000-00000000070${index}`,
}));

async function answerCards(page: Page): Promise<void> {
  await page.route(
    "https://api.scryfall.com/cards/collection",
    async (route) => {
      const { identifiers } = route.request().postDataJSON();
      const data = identifiers.map((asked: { id?: string; name?: string }) => ({
        ...GRIZZLY_BEARS_PRINTINGS_RECORDED[0],
        ...asked,
        name:
          SEEDS.find(({ scryfallId }) => scryfallId === asked.id)?.name ??
          asked.name,
      }));
      await route.fulfill({ json: { object: "list", not_found: [], data } });
    }
  );
}

async function bodyOf(answer: APIResponse): Promise<Record<string, unknown>> {
  expect(answer.ok(), await answer.text()).toBe(true);
  const body: unknown = await answer.json();
  if (typeof body !== "object" || body === null) throw new Error("No body");
  return { ...body };
}

/** Creates a build with these copies of the main build's lands. */
async function addBuild(
  page: Page,
  deckId: string,
  name: string,
  lands: Readonly<Record<string, number>>
): Promise<void> {
  const builds = `/api/decks/${deckId}/builds`;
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
  const edits = Object.entries(lands).map(([land, quantity]) => ({
    kind: "setLine",
    zone: "main",
    card: null,
    name: land,
    quantity,
  }));
  await bodyOf(
    await page.request.patch(`${builds}/${build.id}/cards`, {
      data: { mainFingerprint, edits },
    })
  );
}

/** The main build's lands as the server has them. */
async function mainLands(
  page: Page,
  deckId: string
): Promise<Record<string, number>> {
  const { cards } = await bodyOf(
    await getThroughApi(page.request, `/api/decks/${deckId}`)
  );
  if (!Array.isArray(cards)) throw new Error("The deck has no cards");
  return Object.fromEntries(
    cards.map(({ name, quantity }) => [name, quantity])
  );
}

test("a player promotes a change of a build, takes it back, and makes the build the main one", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Ines",
    email: `deck-build-promote-${Date.now()}@test.local`,
    address: "203.0.113.82",
  });
  await answerCards(page);
  /** A picture of the open dialog at each width, where nothing may stick out of the page. */
  const pictures = async (name: string) => {
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [360, 740],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        animations: "disabled",
      });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  };

  const deckId = await createDeckThroughApi(page.request, "Lands to promote");
  await addCardsThroughApi(page.request, deckId, SEEDS);
  await addBuild(page, deckId, "Table B2", { Forest: 4, Swamp: 0 });
  await addBuild(page, deckId, "Budget", { Island: 3 });
  await page.goto(`/en/builder/${deckId}?build=table-b2`);
  await expect(
    page.getByRole("heading", {
      name: "You are editing the build “Table B2”",
    })
  ).toBeVisible();

  const promote = page.getByRole("dialog", {
    name: "Promote changes to the main build",
  });
  const preview = promote.getByRole("button", { name: "See what happens" });
  const forest = promote.getByRole("checkbox", {
    name: "Forest (Main deck): 6 in the main build, 4 in this build",
  });

  await test.step("the changes of the build are chosen, at a finger's size", async () => {
    await page
      .getByRole("button", { name: "Promote to the main build" })
      .press("Enter");
    await expect(forest).toBeVisible();
    await preview.press("Enter");
    await expect(promote.getByRole("alert")).toHaveText(
      "Choose at least one change."
    );
    await pictures("promote-choices");

    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    for (const control of [
      promote
        .getByText(/^Forest \(Main deck\)/)
        .locator("xpath=ancestor::label"),
      promote.getByRole("button", { name: "Choose all" }),
      preview,
    ]) {
      const box = await control.boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await test.step("the preview says what the other build becomes, by keyboard alone", async () => {
    await forest.press("Space");
    await preview.press("Enter");
    await expect(
      promote.getByRole("heading", { name: "What happens to each build" })
    ).toBeFocused();
    await expect(
      promote.getByRole("heading", { name: "Budget" })
    ).toBeVisible();
    await expect(
      promote.getByText("“Table B2” keeps its cards.")
    ).toBeVisible();
    await expect(promote.getByText("1 card changes")).toHaveCount(2);
    expect(await mainLands(page, deckId)).toMatchObject({ Forest: 6 });
    await pictures("promote-preview");
  });

  await test.step("the change is in the main build, then taken back", async () => {
    await promote.getByRole("button", { name: "Promote 1 change" }).click();
    await expect(
      promote.getByText(/^The main build has these changes now/)
    ).toBeVisible();
    expect(await mainLands(page, deckId)).toEqual({
      Forest: 4,
      Island: 6,
      Swamp: 2,
    });
    await pictures("promote-done");

    await promote.getByRole("button", { name: "Undo" }).click();
    await expect(promote.getByText(/^The promotion is undone/)).toBeVisible();
    expect(await mainLands(page, deckId)).toEqual({
      Forest: 6,
      Island: 6,
      Swamp: 2,
    });
    await promote.getByRole("button", { name: "Close" }).last().click();
    await expect(promote).toBeHidden();
  });

  await test.step("the build becomes the main one, and the old one a build", async () => {
    await page
      .getByRole("button", { name: "Make this the main build" })
      .click();
    const makeMain = page.getByRole("dialog", {
      name: "Make “Table B2” the main build?",
    });
    const confirm = makeMain.getByRole("button", {
      name: "Make it the main build",
    });
    await expect(confirm).toBeVisible();
    await pictures("make-main");
    await confirm.click();
    await expect(
      makeMain.getByText(/^“Table B2” is now the main build/)
    ).toBeVisible();
    expect(await mainLands(page, deckId)).toEqual({ Forest: 4, Island: 6 });
    await makeMain
      .getByRole("button", { name: "Go to the main build" })
      .click();

    await page
      .getByRole("button", { name: "Main build: see the builds of this deck" })
      .click();
    const list = page.getByRole("dialog", { name: "Builds of this deck" });
    await expect(
      list.getByRole("button", { name: "Open Previous main build" })
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(list).toBeHidden();
  });

  await test.step("a restore shows the builds first, and writes nothing when refused", async () => {
    await page.getByRole("button", { name: "Snapshot list" }).click();
    await page
      .getByRole("button", { name: "Restore to this snapshot" })
      .first()
      .click();
    await page.getByRole("button", { name: "Confirm", exact: true }).click();
    const restore = page.getByRole("dialog", {
      name: /^Restore “Main build ·/,
    });
    await expect(
      restore.getByRole("heading", { name: "Budget" })
    ).toBeVisible();
    await pictures("restore-preview");
    await restore.getByRole("button", { name: "Cancel" }).click();
    await expect(restore).toBeHidden();
    expect(await mainLands(page, deckId)).toEqual({ Forest: 4, Island: 6 });
  });

  await page.context().close();
});
