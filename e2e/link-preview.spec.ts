import { expect, test } from "@playwright/test";

/**
 * What a chat app finds when someone pastes a link to a page that has no
 * image of its own (I-46 requirement 2.4), on the built app: the site's
 * default image, at an address that answers with a PNG. It was an SVG, which
 * Discord does not read.
 *
 * The requests carry no session, but the gate's test-mode auth bypass lets
 * every path through; `src/middleware.test.ts` proves the image needs no
 * sign-in.
 */
for (const path of ["/", "/fr/rules/game-changers"]) {
  test(`a link to ${path} previews with the site's PNG image, shown large`, async ({
    page,
    request,
  }) => {
    await page.goto(path);

    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
      "content",
      "summary_large_image"
    );
    const address = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    // Absolute, on the public site's address: fetch the same path here.
    const { pathname } = new URL(address ?? "");
    expect(pathname).toBe("/og-image.png");

    const image = await request.get(pathname);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
  });
}

/**
 * The oEmbed endpoint (I-46 requirement 2.7) on the built app. Its own JSON, not
 * the site's "not found" page, shows that next-intl did not rewrite the address
 * to a locale path.
 */
test("a chat app reaches the oEmbed endpoint outside any locale", async ({
  request,
}) => {
  const unnamed = await request.get("/oembed?format=json");
  expect(unnamed.status()).toBe(404);
  expect(await unnamed.json()).toEqual({ error: "Not found" });

  const xml = await request.get("/oembed?format=xml");
  expect(xml.status()).toBe(501);
});
