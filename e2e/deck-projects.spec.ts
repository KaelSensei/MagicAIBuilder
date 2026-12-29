/**
 * A player follows a deck project: created from a template, filled by their own decks, with another
 * deck chosen, a slot skipped, a commander planned and one refused, then deleted (I-113 slice 2).
 *
 * One account of this test's own, with the real routes and database. The Scryfall stand-in holds
 * Talrand, Sky Summoner, a blue commander.
 *
 * @module e2e/deck-projects
 */
import type { Locator, Page, TestInfo } from "@playwright/test";
import { expect, forwardScryfallToStandIn, test } from "./fixtures";
import {
  addCardsThroughApi,
  createDeckThroughApi,
  getThroughApi,
} from "./helpers";
import { newPlayer } from "./new-player";
import { expectNoHorizontalScroll } from "./phone/phone-gate";
import { setTouchScreen } from "./touch-screen";

const TALRAND = "Talrand, Sky Summoner";
/** Long enough to wrap at 360 px, with a word that has to break. */
const LONG_DECK = "Asmoranomardicadaistinaculdacar and the Sky Summoner";

/** A picture at each width, where nothing may stick out of the page. */
async function pictures(
  page: Page,
  testInfo: TestInfo,
  name: string,
  part: Locator
): Promise<void> {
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
}

/** The server's answer to the next write of a project. */
async function answered(
  page: Page,
  method: "POST" | "PATCH" | "DELETE",
  act: () => Promise<unknown>
): Promise<number> {
  const answer = page.waitForResponse(
    (response) =>
      response.request().method() === method &&
      new URL(response.url()).pathname.startsWith("/api/projects")
  );
  await act();
  return (await answer).status();
}

/** A Commander deck led by Talrand. */
async function aBlueDeck(page: Page, name: string): Promise<string> {
  const deckId = await createDeckThroughApi(page.request, name);
  await addCardsThroughApi(page.request, deckId, [
    {
      scryfallId: "1be3ed47-072e-481a-b3d9-dc232ac4b24f",
      name: TALRAND,
      typeLine: "Legendary Creature — Merfolk Wizard",
      category: "commander",
      colorIdentity: ["U"],
      cmc: 4,
      isCommander: true,
    },
  ]);
  return deckId;
}

test("a player follows the 32 colour identities across their decks", async ({
  browser,
}, testInfo) => {
  test.slow();
  const page = await newPlayer(browser, {
    name: "Priya",
    email: `deck-projects-${Date.now()}@test.local`,
    address: "203.0.113.98",
  });
  await forwardScryfallToStandIn(page.context());
  const first = await aBlueDeck(page, LONG_DECK);
  const second = await aBlueDeck(page, "Second blue deck");
  /** The project's address without a locale, once it is created. */
  let address = "";
  const slot = (name: string) =>
    page
      .getByRole("listitem")
      .filter({ has: page.getByRole("heading", { name, exact: true }) });

  await test.step("the statistics and the decks lead to an empty list, which says what a project is", async () => {
    await page.goto("/en/stats");
    await expect(
      page.getByRole("link", { name: "See what is left, in a deck project" })
    ).toHaveAttribute("href", "/projects");
    await page.goto("/en/decks");
    await page.getByRole("link", { name: "Deck projects" }).click();
    await expect(page).toHaveURL(/\/projects$/);
    const empty = page.getByText(/^You have no project yet\./);
    await expect(empty).toBeVisible();
    await pictures(page, testInfo, "projects-empty-en", empty);
  });

  await test.step("they create a project, which their earliest deck fills", async () => {
    await page.getByRole("button", { name: "New project" }).click();
    const dialog = page.getByRole("dialog", { name: "New project" });
    await dialog
      .getByRole("textbox", { name: "Project name" })
      .fill("One deck for each identity");
    const create = dialog.getByRole("button", { name: "Create the project" });
    await pictures(page, testInfo, "projects-new-en", create);
    expect(await answered(page, "POST", () => create.click())).toBe(201);
    await expect(page).toHaveURL(/\/projects\/[^/]+$/);
    address = `/projects/${new URL(page.url()).pathname.split("/").at(-1)}`;
    await expect(
      page.getByText("1 of 32 built, 0 planned, 31 empty")
    ).toBeVisible();
    await expect(
      slot("Blue").getByRole("link", { name: LONG_DECK })
    ).toHaveAttribute("href", `/builder/${first}`);
    await pictures(page, testInfo, "project-en", slot("Blue"));
  });

  await test.step("they choose their other blue deck by keyboard, and skip a slot", async () => {
    await page
      .getByRole("button", { name: "Use this deck: Second blue deck" })
      .focus();
    expect(
      await answered(page, "PATCH", () => page.keyboard.press("Enter"))
    ).toBe(200);
    await expect(slot("Blue").getByText("You chose this deck.")).toBeVisible();
    await expect(slot("Blue").getByRole("link").first()).toHaveAttribute(
      "href",
      `/builder/${second}`
    );
    await expect(
      page.getByRole("heading", { name: "Blue", exact: true })
    ).toBeFocused();

    await answered(page, "PATCH", () =>
      page.getByRole("button", { name: "Skip this slot: Colourless" }).click()
    );
    await expect(
      page.getByText("1 of 31 built, 0 planned, 30 empty, 1 skipped")
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Take this slot back: Colourless" })
    ).toBeFocused();
  });

  await test.step("a commander of another identity is refused in a sentence", async () => {
    await page
      .getByRole("button", { name: "Plan a commander: Red", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "Plan a commander: Red" });
    await dialog
      .getByRole("textbox", { name: "Search for a card…" })
      .fill("Talrand");
    await dialog
      .getByRole("button", { name: /^Talrand/ })
      .first()
      .click();
    await dialog
      .getByRole("textbox", { name: "Note (optional)" })
      .fill("goblins");
    expect(
      await answered(page, "PATCH", () =>
        dialog.getByRole("button", { name: "Save the plan" }).click()
      )
    ).toBe(409);
    const refusal = dialog.getByRole("alert");
    await expect(refusal).toHaveText(
      "This commander does not fit the slot: its colour identity is Blue, and the slot asks for Red."
    );
    await pictures(page, testInfo, "project-plan-refused-en", refusal);
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(slot("Red").getByText("Empty")).toBeVisible();
  });

  await test.step("a deleted deck empties its slot, where they plan its commander again", async () => {
    for (const deckId of [first, second]) {
      expect((await page.request.delete(`/api/decks/${deckId}`)).ok()).toBe(
        true
      );
    }
    await page.reload();
    await expect(slot("Blue").getByText("Empty")).toBeVisible();

    await page
      .getByRole("button", { name: "Plan a commander: Blue", exact: true })
      .click();
    const dialog = page.getByRole("dialog", { name: "Plan a commander: Blue" });
    await dialog
      .getByRole("textbox", { name: "Search for a card…" })
      .fill("Talrand");
    await dialog
      .getByRole("button", { name: /^Talrand/ })
      .first()
      .click();
    await dialog
      .getByRole("textbox", { name: "Note (optional)" })
      .fill("counterspells");
    expect(
      await answered(page, "PATCH", () =>
        dialog.getByRole("button", { name: "Save the plan" }).click()
      )
    ).toBe(200);
    await expect(slot("Blue").getByText(TALRAND)).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Change the plan: Blue", exact: true })
    ).toBeFocused();
    await expect(
      page.getByText("0 of 31 built, 1 planned, 30 empty, 1 skipped")
    ).toBeVisible();
    await pictures(page, testInfo, "project-planned-en", slot("Blue"));

    await page.setViewportSize({ width: 360, height: 740 });
    await setTouchScreen(page, true);
    for (const name of [
      "Change the plan",
      "Remove the plan",
      "Skip this slot",
    ]) {
      const box = await page
        .getByRole("button", { name: `${name}: Blue`, exact: true })
        .boundingBox();
      expect(box?.height).toBeGreaterThanOrEqual(44);
    }
    await setTouchScreen(page, false);
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await test.step("the project speaks French", async () => {
    await page.goto(`/fr${address}`);
    // Exact: two of the slot's buttons say "prévu" too.
    await expect(
      slot("Bleu").getByText("Prévu", { exact: true })
    ).toBeVisible();
    await expect(
      page.getByText("0 sur 31 construit, 1 prévu, 30 vides, 1 écarté")
    ).toBeVisible();
    await pictures(page, testInfo, "project-fr", slot("Bleu"));
  });

  await test.step("another player cannot open it", async () => {
    // Without a session, this stack signs a browser in as its test player.
    const context = await browser.newContext();
    const other = await context.newPage();
    await other.goto(`/en${address}`);
    await expect(
      other.getByText(
        "This project does not exist, or it belongs to another player."
      )
    ).toBeVisible();
    await context.close();
  });

  await test.step("they delete the project, and their decks stay", async () => {
    const kept = await aBlueDeck(page, "Kept blue deck");
    await page.goto(`/en${address}`);
    await expect(
      slot("Blue").getByRole("link", { name: "Kept blue deck" })
    ).toBeVisible();
    await page.getByRole("button", { name: "Delete the project" }).click();
    const dialog = page.getByRole("dialog", { name: "Delete the project" });
    await expect(
      dialog.getByText(/none is changed, moved or deleted\.$/)
    ).toBeVisible();
    const confirm = dialog.getByRole("button", { name: "Delete", exact: true });
    await pictures(page, testInfo, "project-delete-en", confirm);
    expect(await answered(page, "DELETE", () => confirm.click())).toBe(204);
    await expect(page).toHaveURL(/\/projects$/);
    await expect(page.getByText(/^You have no project yet\./)).toBeVisible();
    expect((await getThroughApi(page.request, `/api/decks/${kept}`)).ok()).toBe(
      true
    );
  });

  await page.context().close();
});
