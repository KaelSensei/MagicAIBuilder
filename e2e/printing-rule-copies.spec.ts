/**
 * A player copies another player's deck and adds their card package, first without a printing rule,
 * then with one: a fork keeps the deck's printings unless they choose their rule, a package follows
 * the rule unless they choose its printings (I-57 slice 8).
 *
 * Two accounts of this test's own, on the real routes and database. The server asks the Scryfall
 * stand-in, which holds two recorded printings of Grizzly Bears: The Zeta Set (2026), which the deck
 * and the package name, and Tenth Edition (2007), which the rule "The original" chooses.
 *
 * @module e2e/printing-rule-copies
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
  publishDeckThroughApi,
  showPhoneStatistics,
  waitForBuilder,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";

const CARD = "Grizzly Bears";
const ZETA_SET = "6090e321-94c3-4755-b01e-121ea1828fbd";
const TENTH_EDITION = "409f9b88-f03e-40b6-9883-68c14c37c0de";
const DESKTOP = { width: 1280, height: 900 } as const;
const PHONE = { width: 390, height: 844 } as const;

const BEARS = {
  scryfallId: ZETA_SET,
  name: CARD,
  manaCost: "{1}{G}",
  cmc: 2,
  typeLine: "Creature — Bear",
  colorIdentity: ["G"],
  category: "creature",
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** The rows of the card the server holds, as `"<copies>: <printing> <reason>"`. */
async function savedBears(page: Page, deckId: string) {
  const answer = await getThroughApi(page.request, `/api/decks/${deckId}`);
  const deck: unknown = await answer.json();
  if (!isRecord(deck) || !Array.isArray(deck.cards)) return [];
  return deck.cards
    .filter(isRecord)
    .filter(({ name }) => name === CARD)
    .map(
      ({ quantity, scryfallId, printingSource }) =>
        `${quantity}: ${scryfallId} ${printingSource}`
    );
}

/** The deck the builder opened. */
async function openedDeckId(page: Page): Promise<string> {
  await page.waitForURL(/\/builder\/[^/]+$/);
  return new URL(page.url()).pathname.split("/").at(-1) ?? "";
}

/** Opens the packages panel and previews one package against the open deck. */
async function openPackage(page: Page, name: string): Promise<Locator> {
  await page.getByRole("button", { name: "Card packages" }).click();
  const listed = page.getByRole("article").filter({ hasText: name });
  await listed.getByRole("button", { name: "Preview" }).click();
  await expect(listed.getByRole("checkbox")).toBeChecked();
  return listed;
}

/** Pictures of `subject`, settled, on a computer and on a phone. */
async function capture(
  page: Page,
  testInfo: TestInfo,
  subject: Locator,
  name: string
): Promise<void> {
  for (const size of [PHONE, DESKTOP]) {
    await page.setViewportSize(size);
    await subject.scrollIntoViewIfNeeded();
    await expect(subject).toBeInViewport();
    await expect(subject).toHaveCSS("opacity", "1");
    if (size === PHONE) await expectNoHorizontalScroll(page);
    await page.screenshot({
      path: testInfo.outputPath(`${name}-${size.width}.png`),
      animations: "disabled",
    });
  }
}

test("a copied deck and a card package take their own printings, or those of the player's rule", async ({
  browser,
}, testInfo) => {
  const stamp = Date.now();
  const author = await newPlayer(browser, {
    name: "Bastien",
    email: `printing-copies-author-${stamp}@test.local`,
    address: "203.0.113.71",
  });
  // Modern: Commander would allow one copy of the card.
  const sourceId = await createDeckThroughApi(
    author.request,
    "Bears to copy",
    "modern"
  );
  await addCardsThroughApi(author.request, sourceId, [
    { ...BEARS, quantity: 3, printingSource: "explicit" },
  ]);
  await publishDeckThroughApi(author.request, sourceId);
  const packageName = `Bear package ${stamp}`;
  const shared = await author.request.post("/api/community/card-packages", {
    data: {
      name: packageName,
      category: "tribal",
      isPublic: true,
      cards: [
        {
          scryfallId: ZETA_SET,
          name: CARD,
          quantity: 1,
          colorIdentity: ["G"],
        },
      ],
    },
  });
  expect(shared.ok(), await shared.text()).toBe(true);
  await author.context().close();

  const page = await newPlayer(browser, {
    name: "Noor",
    email: `printing-copies-${stamp}@test.local`,
    address: "203.0.113.72",
  });
  /** A Commander deck of the player's, whose green commander lets the Bears in (CR 903.5c). */
  const greenDeck = async (name: string) => {
    const deckId = await createDeckThroughApi(page.request, name);
    await addCardsThroughApi(page.request, deckId, [
      {
        scryfallId: "00000000-0000-4000-8000-000000000571",
        name: "Green Leader",
        typeLine: "Legendary Creature — Bear",
        colorIdentity: ["G"],
        category: "commander",
        isCommander: true,
      },
    ]);
    return deckId;
  };
  /** Opens the deck in the builder and previews the package against it. */
  const previewPackage = async (deckId: string) => {
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    return openPackage(page, packageName);
  };
  const forkButton = page.getByRole("button", { name: "Fork deck" });
  const added = page.getByText("1 card added to the main deck.");

  await test.step("without a rule, one press copies the deck as it is", async () => {
    await page.goto(`/deck/${sourceId}`);
    await forkButton.click();

    const copyId = await openedDeckId(page);
    expect(await savedBears(page, copyId)).toEqual([`3: ${ZETA_SET} explicit`]);
  });

  await test.step("without a rule, the package offers no choice and keeps its printing", async () => {
    const deckId = await greenDeck("Package without a rule");
    const listed = await previewPackage(deckId);
    await expect(listed.getByRole("radio")).toHaveCount(0);
    await listed.getByRole("button", { name: "Add 1 card" }).click();

    await expect(added).toBeVisible();
    expect(await savedBears(page, deckId)).toEqual([`1: ${ZETA_SET} source`]);
  });

  await test.step("they save the original printing as their rule", async () => {
    await page.goto("/settings/printings");
    await page.getByRole("radio", { name: "The original" }).check();
    await page.getByRole("button", { name: "Save", exact: true }).click();
    await expect(page.getByText("Your rule is saved.")).toBeVisible();
  });

  const dialog = page.getByRole("dialog", { name: "Copy this deck" });

  await test.step("with a rule, the copy still keeps the deck's printings unless they choose", async () => {
    await page.goto(`/deck/${sourceId}`);
    await forkButton.click();
    await expect(
      dialog.getByRole("radio", { name: "Keep this deck’s printings" })
    ).toBeChecked();
    await capture(page, testInfo, dialog, "fork-choice");
    await dialog.getByRole("button", { name: "Copy the deck" }).click();

    const copyId = await openedDeckId(page);
    expect(await savedBears(page, copyId)).toEqual([`3: ${ZETA_SET} explicit`]);
  });

  await test.step("under the rule, they read how it chose, then open the copy", async () => {
    await page.goto(`/deck/${sourceId}`);
    await forkButton.click();
    await dialog.getByRole("radio", { name: "Use my printing rule" }).check();
    await dialog.getByRole("button", { name: "Copy the deck" }).click();
    await expect(
      dialog.getByText("3 cards: chosen by your printing rule.")
    ).toBeVisible();
    await capture(page, testInfo, dialog, "fork-summary");
    await dialog.getByRole("button", { name: "Open my copy" }).click();

    const copyId = await openedDeckId(page);
    expect(await savedBears(page, copyId)).toEqual([
      `3: ${TENTH_EDITION} rule`,
    ]);
  });

  await test.step("a package follows the rule at first, and says so", async () => {
    const deckId = await greenDeck("Package under a rule");
    const listed = await previewPackage(deckId);
    await expect(
      listed.getByRole("radio", { name: "Use my printing rule" })
    ).toBeChecked();
    await listed.getByRole("group").scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath("package-choice-1280.png"),
      animations: "disabled",
    });
    await listed.getByRole("button", { name: "Add 1 card" }).click();

    await expect(added).toBeVisible();
    const summary = page.getByText("1 card: chosen by your printing rule.");
    await summary.scrollIntoViewIfNeeded();
    await expect(summary).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath("package-summary-1280.png"),
      animations: "disabled",
    });
    expect(await savedBears(page, deckId)).toEqual([
      `1: ${TENTH_EDITION} rule`,
    ]);
  });

  await test.step("on a phone, the package keeps its printing on request", async () => {
    const deckId = await greenDeck("Package on a phone");
    await page.setViewportSize(PHONE);
    await page.goto(`/builder/${deckId}`);
    await waitForBuilder(page);
    await showPhoneStatistics(page);
    const listed = await openPackage(page, packageName);
    const keep = listed.getByRole("radio", {
      name: "Keep this package’s printings",
    });
    await keep.check();
    await expectNoHorizontalScroll(page);
    await keep.scrollIntoViewIfNeeded();
    await page.screenshot({
      path: testInfo.outputPath("package-choice-390.png"),
      animations: "disabled",
    });
    await listed.getByRole("button", { name: "Add 1 card" }).click();

    await expect(added).toBeVisible();
    expect(await savedBears(page, deckId)).toEqual([`1: ${ZETA_SET} source`]);
  });

  await page.context().close();
});
