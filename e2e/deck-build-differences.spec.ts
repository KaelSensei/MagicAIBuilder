/**
 * A player reads what sets a build apart from the main build, copies the swap list, downloads it as
 * CSV, compares the build with a saved version, and makes another build from the copied text (I-55
 * slice 4).
 *
 * An account of this test's own, with the real routes and database. The card lookup of the pasted
 * list is answered here.
 *
 * @module e2e/deck-build-differences
 */
import { readFile } from "node:fs/promises";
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

const CARDS = [
  { name: "Forest", typeLine: "Basic Land — Forest", category: "land" },
  { name: "Llanowar Elves", typeLine: "Creature", category: "creature" },
  { name: "Sol Ring", typeLine: "Artifact", category: "ramp" },
] as const;
const SWAP_LIST =
  "OUT 2 Forest\nOUT 1 Llanowar Elves\nMOVE 1 Sol Ring > Sideboard";

const seeds = CARDS.map((card, index) => ({
  ...card,
  scryfallId: `00000000-0000-4000-8000-00000000056${index}`,
  quantity: card.name === "Forest" ? 6 : 1,
}));

async function bodyOf(answer: APIResponse): Promise<Record<string, unknown>> {
  expect(answer.ok(), await answer.text()).toBe(true);
  const body: unknown = await answer.json();
  if (typeof body !== "object" || body === null) throw new Error("No body");
  return { ...body };
}

/** The deck on its build, two Forests and an elf out, the Sol Ring in the sideboard. */
async function openEditedBuild(page: Page, deckId: string): Promise<void> {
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
  await page.getByRole("button", { name: "Remove one Llanowar Elves" }).click();
  await page.getByRole("button", { name: "Remove one Forest" }).click();
  await page.getByRole("button", { name: "Remove one Forest" }).click();
  await page.getByRole("button", { name: "More actions for Sol Ring" }).click();
  await page
    .getByRole("menuitem", { name: "Move to: Sideboard", exact: true })
    .click();
  await expect(page.getByText("All changes saved")).toBeVisible();
}

test("a player compares a build, takes the swap list away and pastes it back", async ({
  browser,
}, testInfo) => {
  const page = await newPlayer(browser, {
    name: "Noor",
    email: `deck-build-differences-${Date.now()}@test.local`,
    address: "203.0.113.65",
  });
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.route("https://api.scryfall.com/cards/collection", (route) =>
    route.fulfill({
      json: {
        object: "list",
        not_found: [],
        data: CARDS.map(({ name }) => ({
          ...GRIZZLY_BEARS_PRINTINGS_RECORDED[0],
          name,
        })),
      },
    })
  );
  const deckId = await createDeckThroughApi(page.request, "Elves to compare");
  await addCardsThroughApi(page.request, deckId, seeds);
  await bodyOf(
    await page.request.post(`/api/decks/${deckId}/snapshots`, {
      data: { name: "Before the shop" },
    })
  );
  await openEditedBuild(page, deckId);

  const dialog = page.getByRole("dialog", {
    name: "Compare two lists of this deck",
  });
  const compare = page.getByRole("button", { name: "Compare", exact: true });

  await test.step("the differences are named by kind, on a phone too", async () => {
    await compare.click();
    await expect(dialog.getByText("3 differences")).toBeVisible();
    await expect(dialog.getByRole("heading", { level: 3 })).toHaveText([
      "Out (1)",
      "Moved (1)",
      "Number of copies (1)",
    ]);
    await expect(dialog.getByText("Main deck, then Sideboard")).toBeVisible();
    for (const [width, height] of [
      [1280, 900],
      [390, 844],
      [360, 740],
    ] as const) {
      await page.setViewportSize({ width, height });
      await expectNoHorizontalScroll(page);
      await page.screenshot({
        path: testInfo.outputPath(`build-differences-${width}.png`),
        animations: "disabled",
      });
    }
    await page.setViewportSize({ width: 1280, height: 900 });
  });

  await test.step("the swap list is copied and downloaded", async () => {
    await dialog.getByRole("button", { name: "Copy the swap list" }).click();
    await expect(dialog.getByRole("button", { name: "Copied" })).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
      SWAP_LIST
    );

    const downloading = page.waitForEvent("download");
    await dialog.getByRole("button", { name: "Download as CSV" }).click();
    const file = await downloading;
    expect(file.suggestedFilename()).toBe("Main-build-Table-B2.csv");
    const csv = await readFile(await file.path(), "utf8");
    expect(csv).toMatch(/^\uFEFFChange,Name,Quantity,/);
    expect(csv).toContain('"Moved","Sol Ring",1,"Main deck","Sideboard"');
  });

  await test.step("a saved version is compared with the build, without moving the controls", async () => {
    const copy = dialog.getByRole("button", { name: /^(Copy the|Copied)/ });
    const before = await copy.boundingBox();
    const from = dialog.getByLabel("From");
    const version = from.locator("option", { hasText: "Before the shop" });
    await expect(version).toHaveCount(1);
    await from.selectOption((await version.getAttribute("value")) ?? "");
    await expect(dialog.getByText("3 differences")).toBeVisible();
    expect(await copy.boundingBox()).toEqual(before);
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(compare).toBeFocused();
  });

  await test.step("the copied text makes a second build with the same cards", async () => {
    await page.getByRole("button", { name: "Change build" }).click();
    const builds = page.getByRole("dialog", { name: "Builds of this deck" });
    await builds.getByLabel("Name", { exact: true }).fill("Pasted");
    await builds.getByLabel("A list I paste").check();
    await builds.getByLabel("Card list").fill(SWAP_LIST);
    await builds.getByRole("button", { name: "Create the build" }).click();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "You are editing the build “Pasted”",
      })
    ).toBeVisible();

    await compare.click();
    await dialog.getByLabel("From").selectOption({ label: "Table B2" });
    await expect(
      dialog.getByText("These two lists have the same cards.")
    ).toBeVisible();
  });

  await page.context().close();
});
