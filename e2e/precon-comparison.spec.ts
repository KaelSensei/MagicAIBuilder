import { expect, test } from "./fixtures";

/**
 * The precon catalogue and the comparison of one line (I-17 slice 1, I-106
 * slice 2), signed out, on the five published Foundations Commander decks.
 *
 * The Scryfall stand-in holds none of their cards, so the values that need
 * card data (colour identity, bracket floor) are left to
 * `PreconComparisonView.test.tsx` and `line-comparison.test.ts`.
 */

const DECKS = [
  "Calling All Angels",
  "Keen Engineering",
  "Wretched Ranks",
  "Reign of Dragons",
  "Tramplesaurus Rex",
] as const;

/** Always Watching, a card of Calling All Angels. */
const A_PRINTING_ID = "1c9a58d6-e1d8-4f9a-816f-d5ba7c84ca3e";

const JOURNEYS = [
  {
    language: "English",
    prefix: "",
    released: "Released October 2, 2026",
    size: "100 cards",
    compare: "Compare with the other decks of this line",
    title: /^FDC: the decks side by side$/,
    focus: "Focus this deck: Keen Engineering",
    showAll: "Show every deck",
    back: "In the catalogue: Keen Engineering",
  },
  {
    language: "French",
    prefix: "/fr",
    released: "Sortie le 2 octobre 2026",
    size: "100 cartes",
    compare: "Comparer avec les autres decks de cette gamme",
    title: /^FDC\s: les decks côte à côte$/,
    focus: "Isoler ce deck : Keen Engineering",
    showAll: "Afficher tous les decks",
    back: "Dans le catalogue : Keen Engineering",
  },
] as const;

for (const words of JOURNEYS) {
  test(`a visitor goes from the catalogue to the five decks side by side, in ${words.language}`, async ({
    page,
  }) => {
    await page.goto(`${words.prefix}/precons`);
    const names = page.getByRole("heading", { level: 2 });
    await expect(names).toHaveText([...DECKS]);
    await expect(page.getByText(words.released)).toHaveCount(DECKS.length);
    await expect(page.getByText(words.size)).toHaveCount(DECKS.length);

    await page.getByRole("link", { name: words.compare }).first().click();

    await expect(page).toHaveURL(`${words.prefix}/precons/lines/fdc`);
    await expect(
      page.getByRole("heading", { level: 1, name: words.title })
    ).toBeVisible();
    await expect(names).toHaveText([...DECKS]);

    await page.getByRole("button", { name: words.focus }).press("Enter");
    await expect(names).toHaveText(["Keen Engineering"]);
    await page.getByRole("button", { name: words.showAll }).press("Enter");
    await expect(names).toHaveText([...DECKS]);

    await page.getByRole("link", { name: words.back }).click();
    await expect(page).toHaveURL(
      `${words.prefix}/precons#fdc-keen-engineering-v1`
    );
  });
}

test("the catalogue page sends the browser no card list and asks Scryfall nothing", async ({
  page,
}) => {
  const askedOfScryfall: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).hostname.endsWith("scryfall.com"))
      askedOfScryfall.push(request.url());
  });

  const response = await page.goto("/precons");
  await expect(page.getByRole("heading", { level: 2 })).toHaveCount(
    DECKS.length
  );

  expect(await response?.text()).not.toContain(A_PRINTING_ID);
  expect(askedOfScryfall).toEqual([]);
});

test("a line the catalogue does not hold is not found, with no detour through sign-in", async ({
  page,
}) => {
  const response = await page.goto("/fr/precons/lines/no-such-line");

  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/fr\/precons\/lines\/no-such-line$/);
});
