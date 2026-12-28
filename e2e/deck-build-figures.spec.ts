/**
 * A player reads the bracket, the legality and the price of a build, is told when it is above its
 * target, compares it with the main build and finds both estimates in the list of builds and in
 * My Decks (I-55 slice 5).
 *
 * An account of this test's own, with the real routes and database. The browser's reads of
 * printings from Scryfall are answered here, for whatever printing the page asks for.
 *
 * @module e2e/deck-build-figures
 */
import type { APIResponse, Locator, Page } from "@playwright/test";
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

const CARDS = [
  { name: "Forest", typeLine: "Basic Land — Forest", category: "land" },
  { name: "Llanowar Elves", typeLine: "Creature", category: "creature" },
  { name: "Rhystic Study", typeLine: "Enchantment", category: "draw" },
] as const;

/** Llanowar Elves has no price. */
const PRICES = ["0.10", null, "40.00"] as const;

const seeds = CARDS.map((card, index) => ({
  ...card,
  scryfallId: `00000000-0000-4000-8000-00000000057${index}`,
  quantity: card.name === "Forest" ? 6 : 1,
}));

async function answerPrintings(page: Page): Promise<void> {
  await page.route(
    "https://api.scryfall.com/cards/collection",
    async (route) => {
      const { identifiers } = route.request().postDataJSON();
      const data = identifiers.map((asked: { id?: string; name?: string }) => {
        const index = seeds.findIndex(
          ({ scryfallId, name }) =>
            scryfallId === asked.id || name === asked.name
        );
        return {
          ...GRIZZLY_BEARS_PRINTINGS_RECORDED[0],
          ...asked,
          name: seeds[index]?.name ?? "Grizzly Bears",
          prices: { usd: PRICES[index] ?? null },
        };
      });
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

test("a player reads and compares the bracket, legality and price of a build", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Ines",
    email: `deck-build-figures-${Date.now()}@test.local`,
    address: "203.0.113.67",
  });
  await answerPrintings(page);
  /** A picture at each width, where nothing may stick out of the page. */
  const pictures = async (name: string, part: Locator) => {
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
  };

  const deckId = await createDeckThroughApi(page.request, "Elves with figures");
  await addCardsThroughApi(page.request, deckId, seeds);
  const builds = `/api/decks/${deckId}/builds`;
  const { mainFingerprint } = await bodyOf(
    await getThroughApi(page.request, builds)
  );
  await bodyOf(
    await page.request.post(builds, {
      data: { name: "Table B2", source: { kind: "main" }, mainFingerprint },
    })
  );
  await page.goto(`/en/builder/${deckId}?build=table-b2`);
  const figures = page.getByRole("region", {
    name: "Legality, bracket and price",
  });

  await test.step("a build above its target says so in words", async () => {
    await expect(
      figures.getByText(/^Estimated bracket 3: Clash/)
    ).toBeVisible();
    await expect(
      figures.getByText("Every card is legal in Commander.")
    ).toBeVisible();
    await expect(
      figures.getByText("1 card with no USD from Scryfall")
    ).toBeVisible();
    const target = figures.getByLabel("Target bracket");
    await target.selectOption("2");
    await expect(
      figures.getByText(
        "The estimated bracket (3) is above the target bracket (2)."
      )
    ).toBeVisible();
    await pictures("build-above-target", figures);

    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    const box = await target.boundingBox();
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await test.step("without the Game Changer, the estimate and the price go down", async () => {
    await page
      .getByRole("button", { name: "Remove one Rhystic Study" })
      .click();
    await expect(page.getByText("All changes saved")).toBeVisible();
    await expect(figures.getByText(/^Estimated bracket 1/)).toBeVisible();
    await expect(figures.getByText(/is above the target/)).toBeHidden();
    await expect(
      figures.getByText(/^USD\s40\.00 less than the main build/)
    ).toBeVisible();
    await pictures("build-figures", figures);
  });

  await test.step("the comparison shows the figures before and after", async () => {
    await page.getByRole("button", { name: "Compare", exact: true }).click();
    const dialog = page.getByRole("dialog", {
      name: "Compare two lists of this deck",
    });
    await expect(
      dialog.getByText(/^The price goes down by USD\s40\.00\./)
    ).toBeVisible();
    const bracket = dialog.getByRole("row", { name: /^Estimated bracket/ });
    await expect(bracket.getByRole("cell").first()).toContainText("bracket 3");
    await expect(bracket.getByRole("cell").last()).toContainText("bracket 1");
    await pictures("compared-figures", dialog.getByRole("table"));
    await page.keyboard.press("Escape");
  });

  await test.step("the list of builds gives each its bracket and legality", async () => {
    await page.getByRole("button", { name: "Change build" }).click();
    const list = page
      .getByRole("dialog", { name: "Builds of this deck" })
      .getByRole("list", { name: "Builds" });
    const [main, build] = [
      list.getByRole("listitem").first(),
      list.getByRole("listitem").last(),
    ];
    await expect(main.getByText(/^Estimated bracket 3/)).toBeVisible();
    await expect(build.getByText(/^Estimated bracket 1/)).toBeVisible();
    await expect(build.getByText("Target bracket 2")).toBeVisible();
    await expect(
      build.getByText("Every card is legal in Commander.")
    ).toBeVisible();
    await pictures("builds-with-brackets", build);
  });

  await test.step("My Decks shows the deck once, with its builds and their range", async () => {
    await page.goto("/en/decks");
    const line = page.getByText("2 builds, estimated brackets 1 to 3");
    await expect(line).toBeVisible();
    await expect(line).toHaveCount(1);
    await pictures("deck-list", line);
  });

  await page.context().close();
});
