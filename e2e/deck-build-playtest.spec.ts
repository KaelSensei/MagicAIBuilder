/**
 * A player opens a build of their deck, playtests it, sees the build's cards, records the result,
 * and reads that run with the build and not with the main build (I-55 slice 10).
 *
 * An account of this test's own, with the real routes and database. The browser's reads of
 * printings are answered here.
 *
 * @module e2e/deck-build-playtest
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
  { name: "Forest", quantity: 8 },
  { name: "Island", quantity: 8 },
].map((card, index) => ({
  ...card,
  typeLine: `Basic Land — ${card.name}`,
  category: "land",
  scryfallId: `00000000-0000-4000-8000-00000000071${index}`,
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

/** Creates "Table B2": the main build without its Forests. @returns the build's id */
async function addTableB2(page: Page, deckId: string): Promise<string> {
  const builds = `/api/decks/${deckId}/builds`;
  const { mainFingerprint } = await bodyOf(
    await getThroughApi(page.request, builds)
  );
  const { build } = await bodyOf(
    await page.request.post(builds, {
      data: { name: "Table B2", source: { kind: "main" }, mainFingerprint },
    })
  );
  if (typeof build !== "object" || build === null || !("id" in build)) {
    throw new Error("No build");
  }
  const noForest = {
    kind: "setLine",
    zone: "main",
    card: null,
    name: "Forest",
    quantity: 0,
  };
  await bodyOf(
    await page.request.patch(`${builds}/${build.id}/cards`, {
      data: { mainFingerprint, edits: [noForest] },
    })
  );
  return String(build.id);
}

test("a player playtests a build, and reads the run with that build only", async ({
  browser,
}, testInfo) => {
  test.slow();
  const page = await newPlayer(browser, {
    name: "Nadia",
    email: `deck-build-playtest-${Date.now()}@test.local`,
    address: "203.0.113.83",
  });
  await answerCards(page);
  /** A picture of the page at each width, where nothing may stick out of it. */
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

  const deckId = await createDeckThroughApi(page.request, "Lands to playtest");
  await addCardsThroughApi(page.request, deckId, SEEDS);
  const buildId = await addTableB2(page, deckId);
  const sessions = `/api/decks/${deckId}/playtest-sessions`;
  const playtest = page.getByRole("dialog", {
    name: "Playtest: Lands to playtest",
  });
  const open = page.getByRole("button", { name: "Playtest this build" });

  await test.step("the build's screen opens its playtest, at a finger's size", async () => {
    await page.goto(`/en/builder/${deckId}?build=table-b2`);
    await expect(open).toBeVisible();
    await pictures("build-screen-en");
    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    expect((await open.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });

    await open.press("Enter");
    await expect(
      playtest.getByText(/^You are playing the build “Table B2”/)
    ).toBeVisible();
    await expect(playtest.getByText("Build: Table B2")).toBeVisible();
    await pictures("build-playtest-start-en");
  });

  await test.step("the hand holds the build's cards, none of those it leaves out", async () => {
    await playtest.getByRole("button", { name: "Draw opening hand" }).click();
    // Eight Islands, no Forest: seven in hand, one left.
    await expect(playtest.getByText("Hand: 7 cards")).toBeVisible();
    // A hand starts face down.
    await playtest.getByRole("button", { name: "Show cards" }).click();
    await expect(
      playtest.getByRole("button", { name: "Island", exact: true })
    ).toHaveCount(7);
    await expect(
      playtest.getByRole("button", { name: "Forest", exact: true })
    ).toHaveCount(0);
    await expect(playtest.getByText("Build: Table B2")).toBeVisible();
    await pictures("build-playtest-game-en");
  });

  await test.step("the result is filed under a version of the build", async () => {
    await playtest.getByRole("button", { name: "Win", exact: true }).click();
    await expect(playtest).toBeHidden();

    const main = await bodyOf(await getThroughApi(page.request, sessions));
    expect(main.sessions).toEqual([]);
    expect(main.builds).toEqual([
      { id: buildId, name: "Table B2", games: 1, isDeleted: false },
    ]);
    const table = await bodyOf(
      await getThroughApi(page.request, `${sessions}?build=${buildId}`)
    );
    expect(table.sessions).toEqual([
      expect.objectContaining({ result: "win" }),
    ]);
  });

  await test.step("the build's playtest shows its record", async () => {
    await open.click();
    await expect(playtest.getByText("This build's record")).toBeVisible();
    await expect(playtest.getByText("100%").first()).toBeVisible();
    await pictures("build-playtest-record-en");
    await playtest.getByRole("button", { name: "Close playtest" }).click();
    await expect(playtest).toBeHidden();
  });

  await test.step("the main build's playtest tells it apart, uncounted", async () => {
    await page.getByRole("button", { name: "Go to the main build" }).click();
    await page.getByRole("button", { name: "Playtest", exact: true }).click();
    const played = playtest.getByRole("list", {
      name: "Played as a build, not counted in the main build’s record",
    });
    await expect(played.getByRole("listitem")).toHaveText(["Table B21 game"]);
    await expect(playtest.getByText(/^This deck's record$/)).toHaveCount(0);
    await expect(playtest.getByText(/^Build: /)).toHaveCount(0);
    await pictures("main-playtest-start-en");
    await playtest.getByRole("button", { name: "Close playtest" }).click();
  });

  await test.step("the same in French", async () => {
    await page.goto(`/fr/builder/${deckId}?build=table-b2`);
    const ouvrir = page.getByRole("button", {
      name: "Tester cette configuration",
    });
    await expect(ouvrir).toBeVisible();
    await pictures("build-screen-fr");
    await ouvrir.click();
    const game = page.getByRole("dialog");
    await expect(
      game.getByText(/^Vous jouez la configuration «\s?Table B2\s?»/)
    ).toBeVisible();
    await pictures("build-playtest-start-fr");
    await game
      .getByRole("button", { name: "Piocher la main de départ" })
      .click();
    await expect(game.getByText("Main : 7 cartes")).toBeVisible();
    await expect(game.getByText(/^Configuration\s?: Table B2$/)).toBeVisible();
    await pictures("build-playtest-game-fr");
  });

  await page.context().close();
});
