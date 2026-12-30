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
import { expect, test } from "../fixtures";
import {
  addCollectionCardThroughApi,
  type CollectionCardSeed,
  deleteCollectionCardsThroughApi,
  seedPublicDeck,
  shareDeckThroughApi,
  suppressOnboarding,
} from "../helpers";
import {
  expectControlsFitAThumb,
  expectFieldsKeepThePageStill,
  expectNoCutText,
} from "./phone-controls";
import {
  clearWantedList,
  LONG_NAMES_DECK,
  type PhonePageSeeds,
  removeDeckProjects,
  removeSavedFolder,
  seedCommanderListing,
  seedDeckProject,
  seedDeckToComplete,
  seedPublishedDeck,
  seedSavedDeck,
  seedGiftPage,
  seedWantedList,
} from "./phone-seeds";

/** The seeded owner of the public profile the gate checks. */
const PROFILE_USERNAME = "phonegateowner";

/**
 * The bar at the top of a page: the app's `Header` with its phone menu, the
 * landing page's own navigation, or none (the sign-in card, a table view).
 */
export type PhoneTopBar = "app-header" | "landing-nav" | "none";

/** A page the gate checks. */
export interface PhonePage {
  /** Names the test. */
  readonly name: string;
  /** The address, or a function that seeds the page's data and answers it. */
  readonly path: string | ((seeds: PhonePageSeeds) => Promise<string>);
  /** Whether the page needs the signed-in project's session. */
  readonly signedIn: boolean;
  readonly topBar: PhoneTopBar;
  /**
   * Checks the page in English, then in French, and that none of its text is
   * cut; `path` then has no locale.
   */
  readonly inBothLanguages?: true;
  /** Waits for what the page loads once open, or presses what opens its content. */
  readonly reach?: (page: Page) => Promise<unknown>;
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

/** Compares {@link LONG_NAMES_DECK} with the sealed list, as "What I changed" does. */
async function compareWithSealedList(page: Page): Promise<void> {
  const changes = page.locator("#changes");
  await changes.locator("select").selectOption(LONG_NAMES_DECK.name);
  await changes.getByRole("button").click();
  await changes.getByRole("listitem").first().waitFor();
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
  {
    name: "sign-in",
    path: "/auth/signin",
    signedIn: false,
    topBar: "none",
    inBothLanguages: true,
  },
  {
    name: "sign-up",
    path: "/auth/signup",
    signedIn: false,
    topBar: "none",
    inBothLanguages: true,
  },
  {
    name: "second step",
    path: "/auth/two-step",
    signedIn: false,
    topBar: "none",
    inBothLanguages: true,
  },
  {
    name: "install help",
    path: "/install",
    signedIn: false,
    topBar: "app-header",
    inBothLanguages: true,
  },
  {
    name: "report form",
    path: "/report-problem",
    signedIn: false,
    topBar: "app-header",
    inBothLanguages: true,
    // The form appears once the page has hydrated.
    reach: (page) => page.getByRole("textbox").first().waitFor(),
  },
  {
    name: "API changelog",
    path: "/api-changelog",
    signedIn: false,
    topBar: "app-header",
    inBothLanguages: true,
  },
  {
    name: "page not found",
    path: "/deck/phone-gate-unknown-deck",
    signedIn: false,
    topBar: "app-header",
    inBothLanguages: true,
  },
  {
    name: "offline page with no saved deck",
    path: "/offline/en",
    signedIn: false,
    topBar: "none",
    reach: (page) => page.getByRole("heading", { level: 1 }).waitFor(),
  },
  {
    name: "help index",
    path: "/help",
    signedIn: false,
    topBar: "app-header",
    inBothLanguages: true,
  },
  {
    name: "help article",
    // The longest one, with a decklist and the address of a site.
    path: "/help/import-a-deck",
    signedIn: false,
    topBar: "app-header",
    inBothLanguages: true,
  },
  {
    name: "offline page with no saved deck in French",
    path: "/offline/fr",
    signedIn: false,
    topBar: "none",
    reach: (page) => page.getByRole("heading", { level: 1 }).waitFor(),
  },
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
    name: "changes in a precon",
    path: async ({ seededDeck }) => {
      await seededDeck.create(LONG_NAMES_DECK);
      return "/precons/fdc-calling-all-angels";
    },
    signedIn: true,
    topBar: "app-header",
    inBothLanguages: true,
    reach: compareWithSealedList,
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
    name: "my reports in French",
    path: "/fr/settings/my-reports",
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
    name: "printing settings",
    path: "/settings/printings",
    signedIn: true,
    topBar: "app-header",
  },
  {
    name: "security settings",
    path: "/settings/security",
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
    name: "wanted list",
    path: "/collection/wanted",
    signedIn: true,
    topBar: "app-header",
    inBothLanguages: true,
    reach: (page) =>
      page.getByRole("main").getByRole("listitem").first().waitFor(),
    prepare: seedWantedList,
    cleanUp: clearWantedList,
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
    name: "shared deck",
    path: async ({ request, seededDeck }) => {
      const deckId = await seededDeck.create(LONG_NAMES_DECK);
      return `/share/${await shareDeckThroughApi(request, deckId)}`;
    },
    signedIn: false,
    topBar: "none",
    inBothLanguages: true,
  },
  {
    name: "gift page of a wanted list",
    path: ({ request }) => seedGiftPage(request),
    signedIn: false,
    topBar: "none",
    inBothLanguages: true,
    cleanUp: clearWantedList,
  },
  {
    name: "gift page once somebody is shopping",
    path: ({ request }) => seedGiftPage(request),
    signedIn: false,
    topBar: "none",
    inBothLanguages: true,
    reach: async (page) => {
      const question = page.getByRole("button", {
        name: /shopping|Je cherche un cadeau/,
      });
      const buy = page
        .getByRole("listitem")
        .getByRole("button", { name: /I’m buying this|Je l’achète/ })
        .first();
      // The tab remembers the answer: the second language opens past the question.
      await expect(async () => {
        if (await question.isVisible()) await question.click({ timeout: 500 });
        await expect(buy).toBeVisible({ timeout: 2_000 });
      }).toPass({ timeout: 15_000 });
    },
    cleanUp: clearWantedList,
  },
  {
    name: "what a giver has reserved",
    path: "/wishlist/manage",
    signedIn: false,
    topBar: "none",
    inBothLanguages: true,
    reach: (page) =>
      page.getByText(/^Nothing is reserved|^Rien n’est réservé/).waitFor(),
  },
  {
    // Signed in, so that the vote buttons work.
    name: "public decks of a commander",
    path: seedCommanderListing,
    signedIn: true,
    topBar: "app-header",
    inBothLanguages: true,
  },
  {
    name: "saved decks",
    path: seedSavedDeck,
    signedIn: true,
    topBar: "app-header",
    inBothLanguages: true,
    reach: (page) => page.getByRole("article").first().waitFor(),
    cleanUp: removeSavedFolder,
  },
  {
    name: "deck projects",
    path: async (seeds) => {
      await seedDeckProject(seeds);
      return "/projects";
    },
    signedIn: true,
    topBar: "app-header",
    inBothLanguages: true,
    reach: (page) =>
      page.getByRole("main").getByRole("listitem").first().waitFor(),
    cleanUp: removeDeckProjects,
  },
  {
    name: "deck project",
    path: seedDeckProject,
    signedIn: true,
    topBar: "app-header",
    inBothLanguages: true,
    reach: (page) =>
      page.getByRole("main").getByRole("listitem").first().waitFor(),
    cleanUp: removeDeckProjects,
  },
  {
    name: "deck completed from the collection",
    path: seedDeckToComplete,
    signedIn: true,
    topBar: "app-header",
    inBothLanguages: true,
    reach: (page) =>
      page.getByRole("main").getByRole("listitem").first().waitFor(),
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
 * toggle (I-117 requirements 2.1 and 2.2), which is 44 px both ways (6.1).
 */
async function expectMenuReachesEveryLink(page: Page): Promise<void> {
  // Located by structure, not by name, so a page in any locale can join. The
  // language switches also control a list, but they open a popup menu.
  const toggle = page
    .getByRole("banner")
    .locator("button[aria-controls]:not([aria-haspopup]):visible");
  const target = await toggle.boundingBox();
  const size = Math.min(target?.width ?? 0, target?.height ?? 0);
  expect.soft(size, "the menu button's size").toBeGreaterThanOrEqual(44);
  await toggle.click();
  await expect(toggle).toHaveAttribute("aria-expanded", "true");

  // React may replace the server's generated id while the page starts, so an id
  // read once can name an element that is gone (run 52064618177).
  let links = page.locator("a[href]");
  await expect(async () => {
    const menuId = await toggle.getAttribute("aria-controls");
    links = page.locator(`[id="${menuId}"] a[href]`);
    await expect(links.first()).toBeVisible({ timeout: 500 });
  }).toPass({ timeout: 5_000 });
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
  await expectControlsFitAThumb(page);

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

/** Runs the gate's checks on one address of a page. */
async function checkAddress(
  page: Page,
  testInfo: TestInfo,
  phonePage: PhonePage,
  address: string
): Promise<void> {
  await openPhonePage(page, address);
  await phonePage.reach?.(page);
  await expectNoHorizontalScroll(page);
  await expectControlsFitAThumb(page);
  await expectFieldsKeepThePageStill(page);
  if (phonePage.inBothLanguages) await expectNoCutText(page);
  await expectTopBarFits(page, phonePage.topBar);
  await captureWidths(page, testInfo, phonePage);
  // Still at the tablet width.
  await expectControlsFitAThumb(page);
  if (phonePage.inBothLanguages) await expectNoCutText(page);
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
      async ({ page, request, seededDeck, seededCollection }, testInfo) => {
        const { path, inBothLanguages } = phonePage;
        const phone = page.viewportSize();
        await phonePage.prepare?.(request);
        try {
          const address =
            typeof path === "string"
              ? path
              : await path({ request, seededDeck, seededCollection });
          await checkAddress(page, testInfo, phonePage, address);
          if (inBothLanguages) {
            if (phone) await page.setViewportSize(phone);
            const inFrench = { ...phonePage, name: `${phonePage.name} fr` };
            await checkAddress(page, testInfo, inFrench, `/fr${address}`);
          }
        } finally {
          await phonePage.cleanUp?.(request);
        }
      }
    );
  }
}
