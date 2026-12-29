/**
 * The site cannot save for a while (I-71 slice 11): the player adds a card,
 * sees that it is not saved and which card it is, and keeps it on screen. A
 * change made meanwhile is refused in words. Once the site answers again, the
 * card is saved, once, even though the site had saved it the first time and
 * only its answer was lost. The copilot out of service says so in its panel.
 *
 * The outage is made here, on the deck's own routes: the database cannot be
 * stopped under the other specs. The copilot is taken down the same way.
 *
 * @module e2e/deck-saving-paused.authed
 */
import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  deckCardRow,
  fixtureCards,
  getThroughApi,
  openDeckInListView,
  reloadDeckIntoListView,
  settled,
  suppressOnboarding,
} from "./helpers";

const CARD = {
  id: "00000000-0000-4000-8000-000000000911",
  name: "Zzoutage Ring",
  mana_cost: "{1}",
  cmc: 1,
  type_line: "Artifact",
  oracle_text: "",
  color_identity: [],
  prices: { usd: null, usd_foil: null, eur: null },
};

async function answerCardSearch(page: Page): Promise<void> {
  await page.route("**/api/cache/search**", (route) =>
    route.fulfill({
      json: {
        hit: true,
        data: {
          object: "list",
          total_cards: 1,
          has_more: false,
          data: [CARD],
        },
      },
    })
  );
}

/**
 * Waits for the code that pauses saving. It loads once the builder is idle, which
 * can be after the network has gone quiet: an outage before it arrives is told as
 * a failed save. Its empty status region is the sign that it is there.
 */
async function waitForSavingPause(page: Page): Promise<void> {
  await expect(
    page.locator('main section[tabindex="-1"] > div > output')
  ).toBeAttached({ timeout: 15_000 });
}

/** Takes the deck's routes down; the returned call brings them back. */
async function takeSavingDown(
  page: Page,
  deckId: string,
  { savesTheFirstAdd }: { readonly savesTheFirstAdd: boolean }
): Promise<() => Promise<void>> {
  let answersLost = savesTheFirstAdd ? 1 : 0;
  const routes = new RegExp(`/api/decks/${deckId}(/cards(/[^/]*)?)?$`);
  await page.route(routes, async (route) => {
    if (route.request().method() === "POST" && answersLost > 0) {
      answersLost -= 1;
      await route.fetch();
      await route.abort("connectionreset");
      return;
    }
    await route.fulfill({
      status: 500,
      json: { error: "Failed to reach the database" },
    });
  });
  return () => page.unroute(routes);
}

/** Adds {@link CARD} with quick add and leaves the palette. */
async function quickAdd(
  page: Page,
  words: { readonly title: string }
): Promise<void> {
  await page.keyboard.press("Control+k");
  const palette = page.getByRole("dialog", { name: words.title });
  await page.keyboard.type("Zzoutage");
  await expect(palette.getByRole("option", { selected: true })).toContainText(
    CARD.name
  );
  await page.keyboard.press("Enter");
}

function storedNames(deck: unknown): readonly string[] {
  if (typeof deck !== "object" || deck === null || !("cards" in deck))
    return [];
  if (!Array.isArray(deck.cards)) return [];
  return deck.cards.map((card: { readonly name: string }) => card.name).sort();
}

test("an outage pauses saving, keeps the added card and saves it once when the site is back", async ({
  page,
  request,
  seededDeck,
}) => {
  await answerCardSearch(page);
  const deckId = await seededDeck.create({
    name: "Saving paused",
    cards: fixtureCards(2),
  });
  await openDeckInListView(page, deckId);
  await waitForSavingPause(page);
  const bringBack = await takeSavingDown(page, deckId, {
    savesTheFirstAdd: true,
  });
  const main = page.getByRole("main");
  const title = main.getByText("Saving is paused", { exact: true });
  const recovered = page.getByText(
    "Saving works again. All your changes are saved."
  );

  await test.step("the add is not saved, and the player is told over the palette", async () => {
    await quickAdd(page, { title: "Quick add" });
    await expect(
      page.getByText(/your last changes are not saved yet/)
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(title).toBeVisible();
    await expect(main.getByText(`Not saved yet: ${CARD.name}`)).toBeVisible();
    await expect(deckCardRow(page, CARD.name)).toBeVisible();
    await expect(recovered).toHaveCount(0);
  });

  await test.step("a change made meanwhile is refused in words", async () => {
    await deckCardRow(page, "Fixture Card 0").click();
    await expect(page.getByText(/so this change was not made/)).toBeVisible();
    await expect(deckCardRow(page, "Fixture Card 0")).toBeVisible();
  });

  await test.step("trying while the site is still down changes nothing", async () => {
    await main.getByRole("button", { name: "Try again now" }).click();
    await expect(
      main.getByRole("button", { name: "Try again now" })
    ).toBeVisible();
    await expect(title).toBeVisible();
  });

  await test.step("the site is back: the card is saved, and the player is told", async () => {
    await bringBack();
    // It also tries by itself, so the button may already be gone.
    await expect(recovered).toBeVisible({ timeout: 40_000 });
    await expect(title).toHaveCount(0);
  });

  await test.step("nothing is lost and nothing is doubled", async () => {
    const stored = await getThroughApi(request, `/api/decks/${deckId}`);
    expect(storedNames(await stored.json())).toEqual([
      "Fixture Card 0",
      "Fixture Card 1",
      CARD.name,
    ]);
    await reloadDeckIntoListView(page);
    await expect(deckCardRow(page, CARD.name)).toHaveCount(1);
  });

  await test.step("the deck can be edited again", async () => {
    await deckCardRow(page, "Fixture Card 0").click();
    await expect(deckCardRow(page, "Fixture Card 0")).toHaveCount(0);
  });
});

test("in French, the notice, the recovery and the copilot out of service fit a desktop and a phone", async ({
  page,
  seededDeck,
}, testInfo) => {
  await answerCardSearch(page);
  await suppressOnboarding(page);
  const deckId = await seededDeck.create({
    name: "Saving paused in French",
    cards: [
      {
        scryfallId: "00000000-0000-4000-8000-000000000912",
        name: "Fixture Commander",
        category: "commander",
        isCommander: true,
      },
      ...fixtureCards(2),
    ],
  });
  await page.goto(`/fr/builder/${deckId}`);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await waitForSavingPause(page);
  const bringBack = await takeSavingDown(page, deckId, {
    savesTheFirstAdd: false,
  });
  const main = page.getByRole("main");
  const title = main.getByText("Enregistrement en pause", { exact: true });

  /** Captures the page at both widths; nothing may stick out sideways. */
  const capture = async (
    state: string,
    show: () => Promise<void> = async () => undefined
  ): Promise<void> => {
    for (const [width, height] of [
      [1280, 800],
      [360, 740],
    ] as const) {
      await page.setViewportSize({ width, height });
      await show();
      const overflow = await settled(
        () =>
          page.evaluate(
            () => document.documentElement.scrollWidth - window.innerWidth
          ),
        400
      );
      expect(overflow, `${state} at ${width}`).toBeLessThanOrEqual(0);
      await page.screenshot({
        path: testInfo.outputPath(`${state}-${width}.png`),
        animations: "disabled",
      });
    }
    await page.setViewportSize({ width: 1280, height: 800 });
  };

  /** Closes the message boxes, which cover the page behind them. */
  const closeMessages = async (): Promise<void> => {
    const close = page.getByRole("button", { name: "Ignorer", exact: true });
    await expect(async () => {
      if ((await close.count()) > 0) await close.first().click();
      await expect(close).toHaveCount(0, { timeout: 500 });
    }).toPass();
  };

  await quickAdd(page, { title: "Ajout rapide" });
  await expect(
    page.getByText(/ne sont pas encore enregistrées\. Gardez/)
  ).toBeVisible();
  await capture("paused-over-dialog");
  await page.keyboard.press("Escape");
  await expect(title).toBeVisible();
  await closeMessages();
  await capture("paused");

  await bringBack();
  await main.getByRole("button", { name: "Réessayer maintenant" }).click();
  await expect(
    page.getByText(
      "L’enregistrement a repris. Toutes vos modifications sont enregistrées."
    )
  ).toBeVisible();
  await capture("recovered");

  await closeMessages();
  await page.route("**/api/ai/suggest", (route) =>
    route.fulfill({ status: 503, json: { error: "Unavailable" } })
  );
  await page.getByRole("button", { name: "Analyser le deck" }).click();
  const unavailable = page.getByText(/L’IA est peut-être indisponible/);
  await expect(unavailable).toBeVisible();
  await capture("copilot", async () => {
    if (!(await unavailable.isVisible())) {
      await page.getByRole("button", { name: "Stats", exact: true }).click();
    }
    await unavailable.evaluate((message) =>
      message.scrollIntoView({ block: "center" })
    );
  });
});
