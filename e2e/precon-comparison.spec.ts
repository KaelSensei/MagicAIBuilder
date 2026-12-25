import { expect, test } from "@playwright/test";

/**
 * The comparison page of a precon line (I-106 slice 2), signed out.
 *
 * The published catalogue is empty until I-67 slice 13 imports the first set,
 * so the only journey the built site can show is a line it does not hold. The
 * comparison itself is covered by `PreconComparisonView.test.tsx`; add its
 * journey here with the first imported line.
 */
test("a line the catalogue does not hold is not found, with no detour through sign-in", async ({
  page,
}) => {
  const response = await page.goto("/fr/precons/lines/no-such-line");

  expect(response?.status()).toBe(404);
  await expect(page).toHaveURL(/\/fr\/precons\/lines\/no-such-line$/);
});
