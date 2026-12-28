/**
 * A player reads how many copies a deck with a build needs, and which build is the reason; then they
 * mark that build as assembled separately, and its copies add to the deck's (I-55 slice 9).
 *
 * An account of this test's own, with the real routes and database. The browser's reads of
 * printings are answered here.
 *
 * @module e2e/deck-build-copies
 */
import type { APIResponse, Locator, Page } from "@playwright/test";
import { GRIZZLY_BEARS_PRINTINGS_RECORDED } from "@/lib/scryfall/fixtures/e2e-stand-in-v1";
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

const SEEDS = [
  {
    name: "Relentless Rats",
    quantity: 4,
    oracleText: "A deck can have any number of cards named Relentless Rats.",
  },
  { name: "Swamp Relic", quantity: 1 },
].map((card, index) => ({
  ...card,
  typeLine: "Artifact",
  category: "other",
  scryfallId: `00000000-0000-4000-8000-00000000059${index}`,
}));

async function bodyOf(answer: APIResponse): Promise<Record<string, unknown>> {
  expect(answer.ok(), await answer.text()).toBe(true);
  const body: unknown = await answer.json();
  if (typeof body !== "object" || body === null) throw new Error("No body");
  return { ...body };
}

test("a player reads which build needs more copies, and marks it assembled separately", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Ines",
    email: `deck-build-copies-${Date.now()}@test.local`,
    address: "203.0.113.69",
  });
  await page.route("https://api.scryfall.com/cards/collection", (route) => {
    const { identifiers } = route.request().postDataJSON();
    const data = identifiers.map((asked: { id?: string; name?: string }) => ({
      ...GRIZZLY_BEARS_PRINTINGS_RECORDED[0],
      ...asked,
      name: SEEDS.find(({ scryfallId }) => scryfallId === asked.id)?.name,
    }));
    return route.fulfill({ json: { object: "list", not_found: [], data } });
  });
  /** A picture at each width, where nothing may stick out of the page. */
  const pictures = async (on: Page, name: string, part: Locator) => {
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [360, 740],
    ] as const) {
      await on.setViewportSize({ width, height });
      await part.scrollIntoViewIfNeeded();
      await expectNoHorizontalScroll(on);
      await on.screenshot({
        path: testInfo.outputPath(`${name}-${width}.png`),
        animations: "disabled",
      });
    }
    await on.setViewportSize({ width: 1280, height: 900 });
  };

  const deckId = await createDeckThroughApi(page.request, "Rats in two forms");
  await addCardsThroughApi(page.request, deckId, SEEDS);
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
  await bodyOf(
    await page.request.patch(`${builds}/${build.id}/cards`, {
      data: {
        mainFingerprint,
        edits: [
          {
            kind: "setLine",
            zone: "main",
            card: null,
            name: "Relentless Rats",
            quantity: 9,
          },
        ],
      },
    })
  );

  /** The line of a card in the acquisition plan, on the collection page. */
  const planLine = async (name: string) => {
    await page.goto("/en/collection");
    const open = page.getByRole("button", {
      name: "Acquisition plan",
      exact: true,
    });
    const plan = page.locator("#collection-acquisition-plan");
    // The first press may come before React answers it.
    await expect(async () => {
      if (!(await plan.isVisible())) await open.click();
      await expect(plan).toBeVisible({ timeout: 1_000 });
    }).toPass();
    return plan.getByRole("listitem").filter({ hasText: name });
  };

  await test.step("the plan asks for the most copies one build needs, and names it", async () => {
    const rats = await planLine("Relentless Rats");
    await expect(rats).toContainText("9 to acquire");
    await expect(rats).toContainText("because the build “Table B2” needs 9");
    const relic = page.getByRole("listitem").filter({ hasText: "Swamp Relic" });
    await expect(relic).toContainText("1 to acquire");
    await expect(relic).not.toContainText("Table B2");
    await pictures(page, "plan-largest-need", rats);
  });

  await test.step("the keyboard marks the build, at a finger's size on a phone", async () => {
    await openDeckInListView(page, deckId);
    await page
      .getByRole("button", { name: "Main build: see the builds of this deck" })
      .click();
    const list = page.getByRole("dialog", { name: "Builds of this deck" });
    const box = list.getByRole("checkbox", {
      name: "Assembled separately: Table B2",
      exact: true,
    });
    await expect(box).not.toBeChecked();

    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    // The whole label takes the press.
    const label = list.getByText("Assembled separately", { exact: true });
    expect((await label.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });

    const saved = page.waitForResponse(
      (response) =>
        response.request().method() === "PATCH" &&
        response.url().endsWith(`${builds}/${build.id}`)
    );
    await box.focus();
    await page.keyboard.press("Space");
    expect((await saved).ok()).toBe(true);
    await expect(box).toBeChecked();
    await expect(box).toBeFocused();
    await pictures(page, "build-marked", box);
  });

  await test.step("its copies now add to the deck's", async () => {
    const rats = await planLine("Relentless Rats");
    await expect(rats).toContainText("13 to acquire");
    await expect(rats).toContainText(
      "including 9 for the build “Table B2”, assembled separately"
    );
    const relic = page.getByRole("listitem").filter({ hasText: "Swamp Relic" });
    await expect(relic).toContainText("2 to acquire");
    await pictures(page, "plan-with-separate", rats);
  });

  await page.context().close();
});
