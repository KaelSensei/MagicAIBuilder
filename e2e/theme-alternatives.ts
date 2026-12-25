/**
 * What the computer and the phone specs of the Theme panel's on-theme
 * alternatives share (I-102 slice 4): a Gruul Dragon deck, and the answer of
 * the app's search cache, which the Scryfall stand-in cannot give, since it
 * reads names only.
 *
 * @module e2e/theme-alternatives
 */
import { expect, type Locator, type Page } from "@playwright/test";
import type { DeckSeed } from "./helpers";

/** Arcane Signet and Beast Within are off a Dragon theme. */
export const DRAGON_DECK: DeckSeed = {
  name: "Gruul Dragons",
  cards: [
    {
      scryfallId: "00000000-0000-4000-8000-000000000a10",
      name: "Atarka, World Render",
      typeLine: "Legendary Creature — Dragon",
      colorIdentity: ["R", "G"],
      category: "commander",
      isCommander: true,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000a11",
      name: "Arcane Signet",
      cmc: 2,
      typeLine: "Artifact",
      oracleText:
        "{T}: Add one mana of any color in your commander's color identity.",
      category: "ramp",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000a12",
      name: "Shivan Dragon",
      cmc: 6,
      typeLine: "Creature — Dragon",
      colorIdentity: ["R"],
      category: "creature",
    },
  ],
};

/** Copied from the cards' Scryfall pages, read 2026-12-25; the ids are fixtures. */
const RAMP_DRAGONS = [
  {
    id: "00000000-0000-4000-8000-000000000a21",
    name: "Gadrak, the Crown-Scourge",
    mana_cost: "{2}{R}",
    cmc: 3,
    type_line: "Legendary Creature — Dragon",
    oracle_text:
      "Flying\nGadrak can't attack unless you control four or more artifacts.\nAt the beginning of your end step, create a Treasure token for each nontoken creature that died this turn.",
    color_identity: ["R"],
  },
  {
    id: "00000000-0000-4000-8000-000000000a22",
    name: "Three Tree Mascot",
    mana_cost: "{2}",
    cmc: 2,
    type_line: "Artifact Creature — Shapeshifter",
    oracle_text:
      "Changeling (This card is every creature type.)\n{1}, {T}: Add one mana of any color.",
    color_identity: [],
  },
  {
    id: "00000000-0000-4000-8000-000000000a23",
    name: "Patron of the Arts",
    mana_cost: "{2}{R}",
    cmc: 3,
    type_line: "Creature — Dragon",
    oracle_text: "Flying\nWhen this creature enters, create a Treasure token.",
    color_identity: ["R"],
  },
];

/**
 * Answers the alternatives' search, and leaves every other search alone.
 *
 * @returns the queries answered so far, as sent
 */
export async function answerAlternatives(
  page: Page
): Promise<readonly string[]> {
  const queries: string[] = [];
  await page.route("**/api/cache/search?**", async (route) => {
    const query = new URL(route.request().url()).searchParams.get("query");
    if (!query?.includes("keyword:changeling")) return route.fallback();
    queries.push(query);
    return route.fulfill({
      json: {
        data: {
          object: "list",
          total_cards: RAMP_DRAGONS.length,
          has_more: false,
          data: RAMP_DRAGONS,
        },
      },
    });
  });
  return queries;
}

/**
 * Asserts that nothing around the control scrolls sideways. The builder's
 * panel scrolls on its own, so the page's width says nothing of it.
 *
 * @param control - a control of the Theme panel
 */
export async function expectPanelFits(control: Locator): Promise<void> {
  const tooWide = await control.evaluate((element) => {
    const wide: string[] = [];
    for (let box = element.parentElement; box; box = box.parentElement) {
      const scrolls = /auto|scroll/.test(getComputedStyle(box).overflowX);
      if (scrolls && box.scrollWidth > box.clientWidth) {
        wide.push(`${box.scrollWidth} px in ${box.clientWidth} px`);
      }
    }
    return wide;
  });
  expect(tooWide).toEqual([]);
}
