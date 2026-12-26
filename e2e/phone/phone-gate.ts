/**
 * The phone gate's page list and its checks (I-117 slice 1).
 *
 * The gate blocks for every page in {@link PHONE_PAGES}; a page joins the
 * list, one line, once it passes (I-117 decision "The gate", 2026-12-21).
 * The phone projects of playwright.config.ts run these checks at 360 px in a
 * Pixel-class Chromium and an iPhone-class WebKit.
 *
 * @module e2e/phone/phone-gate
 */
import type {
  APIRequestContext,
  Locator,
  Page,
  TestInfo,
} from "@playwright/test";
import { expect, test, type SeededDecks } from "../fixtures";
import {
  addCollectionCardThroughApi,
  type CollectionCardSeed,
  type DeckSeed,
  deleteCollectionCardsThroughApi,
  publishDeckThroughApi,
  seedPublicDeck,
  shareDeckThroughApi,
  suppressOnboarding,
} from "../helpers";

/** The seeded owner of the public profile the gate checks. */
const PROFILE_USERNAME = "phonegateowner";

/**
 * The bar at the top of a page: the app's `Header` with its phone menu, the
 * landing page's own navigation, or none (the sign-in card, a table view).
 */
export type PhoneTopBar = "app-header" | "landing-nav" | "none";

/** What a page whose address depends on its data seeds that data with. */
export interface PhonePageSeeds {
  readonly request: APIRequestContext;
  /** Decks created here are deleted after the test. */
  readonly seededDeck: SeededDecks;
}

/** A page the gate checks. */
export interface PhonePage {
  /** Names the test. */
  readonly name: string;
  /** The address, or a function that seeds the page's data and answers it. */
  readonly path: string | ((seeds: PhonePageSeeds) => Promise<string>);
  /** Whether the page needs the signed-in project's session. */
  readonly signedIn: boolean;
  readonly topBar: PhoneTopBar;
  /** Seeds what the page shows, before it opens. */
  readonly prepare?: (request: APIRequestContext) => Promise<unknown>;
  /** Removes what `prepare` seeded, pass or fail. */
  readonly cleanUp?: (request: APIRequestContext) => Promise<unknown>;
}

/**
 * The rows the collection page shows on the gate: real names of different
 * lengths, so a long one has to wrap. Fixture UUIDs, as the collection
 * filters match by name.
 */
const COLLECTION_ROWS: readonly CollectionCardSeed[] = [
  {
    scryfallId: "00000000-0000-4000-8000-000000000611",
    name: "Grizzly Bears",
    quantity: 4,
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000612",
    name: "Sol Ring",
    foil: true,
  },
  {
    scryfallId: "00000000-0000-4000-8000-000000000613",
    name: "Asmoranomardicadaistinaculdacar",
    quantity: 2,
  },
];

/** Removes the gate's collection rows. */
function removeCollectionRows(request: APIRequestContext): Promise<void> {
  return deleteCollectionCardsThroughApi(
    request,
    new Set(COLLECTION_ROWS.map((row) => row.name))
  );
}

/** Seeds the gate's collection rows, from a clean slate. */
async function seedCollectionRows(request: APIRequestContext): Promise<void> {
  await removeCollectionRows(request);
  // Three different printings, so the upserts do not collide.
  await Promise.all(
    COLLECTION_ROWS.map((row) => addCollectionCardThroughApi(request, row))
  );
}

/**
 * The deck behind the public deck's page and the table views: a long deck
 * name, a commander, which stands beside the page's actions and narrows them,
 * a card name that is one long word, and a count of two digits.
 */
export const LONG_NAMES_DECK: DeckSeed = {
  name: "Phone Gate Table View of a Deck With a Long Name",
  cards: [
    {
      scryfallId: "00000000-0000-4000-8000-000000000621",
      name: "Rograkh, Son of Rohgahh",
      category: "commander",
      isCommander: true,
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000622",
      name: "Asmoranomardicadaistinaculdacar",
      category: "creature",
    },
    {
      scryfallId: "00000000-0000-4000-8000-000000000623",
      name: "Mountain",
      typeLine: "Basic Land — Mountain",
      category: "land",
      quantity: 35,
    },
  ],
};

/** Seeds {@link LONG_NAMES_DECK} and makes it public. */
export async function seedPublishedDeck({
  request,
  seededDeck,
}: PhonePageSeeds): Promise<string> {
  const deckId = await seededDeck.create(LONG_NAMES_DECK);
  await publishDeckThroughApi(request, deckId);
  return deckId;
}

/** Every page the gate blocks on. Add a page here once it passes. */
export const PHONE_PAGES: readonly PhonePage[] = [
  { name: "landing", path: "/", signedIn: false, topBar: "landing-nav" },
  {
    name: "landing in French",
    path: "/fr",
    signedIn: false,
    topBar: "landing-nav",
  },
  { name: "sign-in", path: "/auth/signin", signedIn: false, topBar: "none" },
  { name: "My Decks", path: "/decks", signedIn: true, topBar: "app-header" },
  { name: "stats", path: "/stats", signedIn: true, topBar: "app-header" },
  {
    name: "game changers",
    path: "/rules/game-changers",
    signedIn: false,
    topBar: "app-header",
  },
  // French, whose tabs and buttons are longer than the English ones.
  {
    name: "comprehensive rules in French",
    // The chapter with the longest web address in its text.
    path: "/fr/rules/comprehensive?chapter=206",
    signedIn: false,
    topBar: "app-header",
  },
  {
    name: "commander changes in French",
    path: "/fr/rules/changes",
    signedIn: false,
    topBar: "app-header",
  },
  {
    name: "commander announcement in French",
    path: "/fr/rules/changes/2026-02-09",
    signedIn: false,
    topBar: "app-header",
  },
  { name: "precons", path: "/precons", signedIn: false, topBar: "app-header" },
  {
    name: "precon deck in French",
    path: "/fr/precons/fdc-calling-all-angels",
    signedIn: false,
    topBar: "app-header",
  },
  {
    name: "precon comparison in French",
    path: "/fr/precons/lines/fdc",
    signedIn: false,
    topBar: "app-header",
  },
  {
    name: "public profile",
    path: `/u/${PROFILE_USERNAME}`,
    signedIn: false,
    topBar: "app-header",
    prepare: (request) => seedPublicDeck(request, PROFILE_USERNAME),
  },
  {
    name: "account settings",
    path: "/settings/account",
    signedIn: true,
    topBar: "app-header",
  },
  {
    name: "API keys settings",
    path: "/settings/api-keys",
    signedIn: true,
    topBar: "app-header",
  },
  {
    name: "notification settings",
    path: "/settings/notifications",
    signedIn: true,
    topBar: "app-header",
  },
  {
    name: "collection",
    path: "/collection",
    signedIn: true,
    topBar: "app-header",
    prepare: seedCollectionRows,
    cleanUp: removeCollectionRows,
  },
  {
    name: "public deck",
    path: async (seeds) => `/deck/${await seedPublishedDeck(seeds)}`,
    signedIn: false,
    topBar: "app-header",
  },
  {
    name: "public deck in French",
    path: async (seeds) => `/fr/deck/${await seedPublishedDeck(seeds)}`,
    signedIn: false,
    topBar: "app-header",
  },
  {
    name: "own public deck in French",
    path: async (seeds) => `/fr/deck/${await seedPublishedDeck(seeds)}`,
    signedIn: true,
    topBar: "app-header",
  },
  {
    name: "table view of a public deck",
    path: async (seeds) => `/deck/${await seedPublishedDeck(seeds)}/table`,
    signedIn: false,
    topBar: "none",
  },
  {
    name: "table view of a shared deck in French",
    path: async ({ request, seededDeck }) => {
      const deckId = await seededDeck.create(LONG_NAMES_DECK);
      return `/fr/share/${await shareDeckThroughApi(request, deckId)}/table`;
    },
    signedIn: false,
    topBar: "none",
  },
];

/**
 * The tablet-portrait width the gate also checks and captures, beside the
 * project's 360 px (I-117 requirements 1.1 and 1.3).
 */
const TABLET_WIDTH = 768;

/** The header's 4rem bar, with room for a top safe-area inset. */
const ONE_ROW_BAR_MAX_HEIGHT = 80;

/** My Decks, Collection and Rules: the menu's primary links (primary-nav). */
const PRIMARY_LINK_COUNT = 3;

/** Opens a page without the first-run start panel (I-39), whose own spec is `onboarding.spec.ts`. */
export async function openPhonePage(page: Page, path: string): Promise<void> {
  await suppressOnboarding(page);
  await page.goto(path);
  await expect(page.locator("main").first()).toBeVisible();
}

/**
 * Asserts the page does not scroll sideways (I-117 requirement 1.3): it is no
 * wider than the viewport the test set. `window.innerWidth` is no measure of
 * that: Chromium's mobile mode zooms out to fit a page too wide, and it grows
 * with the page. A failure names the first elements past the right edge.
 */
export async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const viewportWidth = page.viewportSize()?.width ?? 0;
  const widths = await page.evaluate(
    (width) => ({
      scrollWidth: document.documentElement.scrollWidth,
      overflowing: Array.from(document.body.querySelectorAll("*"))
        .filter((element) => element.getBoundingClientRect().right > width)
        .slice(0, 5)
        .map((element) => {
          const right = Math.round(element.getBoundingClientRect().right);
          const classes = element.getAttribute("class") ?? "";
          return `<${element.tagName.toLowerCase()} class="${classes}"> ends at ${right}`;
        }),
    }),
    viewportWidth
  );
  const overflowing = widths.overflowing.join("; ");
  expect(
    widths.scrollWidth,
    `the page is ${widths.scrollWidth} px wide in a ${viewportWidth} px window: ${overflowing}`
  ).toBeLessThanOrEqual(viewportWidth);
}

/** Asserts a top bar stays one row high (I-117 requirement 2.3). */
async function expectOneRow(bar: Locator): Promise<void> {
  await expect(bar).toBeVisible();
  const box = await bar.boundingBox();
  expect(box?.height ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(
    ONE_ROW_BAR_MAX_HEIGHT
  );
}

/**
 * Checks the page's top bar: one row high, and for the app header a menu
 * that reaches every link.
 */
export async function expectTopBarFits(
  page: Page,
  topBar: PhoneTopBar
): Promise<void> {
  switch (topBar) {
    case "app-header":
      // The banner, not every `header`: a page may open its own section with
      // one (the stats page does).
      await expectOneRow(page.getByRole("banner"));
      await expectMenuReachesEveryLink(page);
      return;
    case "landing-nav":
      await expectOneRow(page.getByRole("navigation").first());
      return;
    case "none":
      return;
    default: {
      const unknown: never = topBar;
      throw new Error(`Unknown top bar: ${String(unknown)}`);
    }
  }
}

/**
 * Opens the header's menu and checks each primary link is visible and inside
 * the window, then that Escape closes the menu and gives focus back to its
 * toggle (I-117 requirements 2.1 and 2.2).
 */
async function expectMenuReachesEveryLink(page: Page): Promise<void> {
  // Located by structure, not by name, so a page in any locale can join. The
  // language switches also control a list, but they open a popup menu.
  const toggle = page
    .getByRole("banner")
    .locator("button[aria-controls]:not([aria-haspopup]):visible");
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");

  const menuId = await toggle.getAttribute("aria-controls");
  const links = page.locator(`[id="${menuId}"] a[href]`);
  await expect(links.first()).toBeVisible();
  // Each link's text, unless it is hidden or runs past the window's edge.
  const unreachable = await links.evaluateAll((elements) =>
    elements
      .filter((element) => {
        const { left, right, width } = element.getBoundingClientRect();
        return width === 0 || left < 0 || right > window.innerWidth;
      })
      .map((element) => element.textContent?.trim() ?? "")
  );
  expect(unreachable).toEqual([]);
  // The account menu may add its own links after the primary ones.
  expect(await links.count()).toBeGreaterThanOrEqual(PRIMARY_LINK_COUNT);

  await page.keyboard.press("Escape");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await expect(toggle).toBeFocused();
}

/**
 * Saves a full-page screenshot at the project's width and at the tablet
 * width, checking there too that the page does not scroll sideways.
 */
export async function captureWidths(
  page: Page,
  testInfo: TestInfo,
  phonePage: PhonePage
): Promise<void> {
  const height = page.viewportSize()?.height ?? 780;
  const project = testInfo.project.name;
  const slug = phonePage.name.replaceAll(" ", "-");
  await page.screenshot({
    path: testInfo.outputPath(`${project}-${slug}-360.png`),
    fullPage: true,
  });
  await page.setViewportSize({ width: TABLET_WIDTH, height });
  await expectNoHorizontalScroll(page);
  await page.screenshot({
    path: testInfo.outputPath(`${project}-${slug}-${TABLET_WIDTH}.png`),
    fullPage: true,
  });
}

/**
 * Declares the gate's test for every listed page of one session kind, tagged
 * `@phone` so only the phone projects run it.
 */
export function definePhoneGateTests({
  signedIn,
}: {
  readonly signedIn: boolean;
}): void {
  for (const phonePage of PHONE_PAGES.filter(
    (listed) => listed.signedIn === signedIn
  )) {
    test(
      `${phonePage.name} fits a phone`,
      { tag: "@phone" },
      async ({ page, request, seededDeck }, testInfo) => {
        await phonePage.prepare?.(request);
        try {
          const { path } = phonePage;
          await openPhonePage(
            page,
            typeof path === "string"
              ? path
              : await path({ request, seededDeck })
          );
          await expectNoHorizontalScroll(page);
          await expectTopBarFits(page, phonePage.topBar);
          await captureWidths(page, testInfo, phonePage);
        } finally {
          await phonePage.cleanUp?.(request);
        }
      }
    );
  }
}
