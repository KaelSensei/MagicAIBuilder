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
 * A guide page used to preview as the home page: it inherited the layout's
 * title and description, with no address (I-46 requirement 2.1). The French
 * article and the rules pages ask search engines to leave them out, and still
 * preview as themselves.
 */
const PAGES_WITHOUT_AN_IMAGE = [
  { path: "/", title: "MagicAIBuilder: Commander Deck Builder" },
  { path: "/rules/game-changers", title: "Game Changers & Banlist" },
  { path: "/fr/help/share-a-deck", title: "Partager un deck" },
  { path: "/fr/precons", title: "Precons Commander" },
  { path: "/install", title: "Install the app" },
  { path: "/fr/api-changelog", title: "Journal de l’API de lecture publique" },
  { path: "/rules/comprehensive", title: "Comprehensive Rules" },
  { path: "/fr/rules/changes", title: "Ce qui a changé en Commander" },
  {
    path: "/rules/changes/2026-02-09",
    title: "Commander changes of February 9, 2026",
  },
] as const;

for (const { path, title } of PAGES_WITHOUT_AN_IMAGE) {
  test(`a link to ${path} previews under that page's title and address`, async ({
    page,
  }) => {
    await page.goto(path);

    for (const tag of [
      'meta[property="og:title"]',
      'meta[name="twitter:title"]',
    ]) {
      await expect(page.locator(tag)).toHaveAttribute("content", title);
    }
    const address = await page
      .locator('meta[property="og:url"]')
      .getAttribute("content");
    expect(new URL(address ?? "").pathname).toBe(path);
  });
}

/**
 * A link to a precon's page, or to its line's comparison, previews with an
 * image of its own (I-17), named in the page's language and answered outside
 * any locale. What the image shows is `precon-social-image.test.ts`'s.
 */
const PRECON_LINKS = [
  {
    path: "/precons/fdc-calling-all-angels",
    image: "/og/precons/fdc-calling-all-angels?v=1",
    alt: "The official Commander deck Calling All Angels",
  },
  {
    path: "/fr/precons/fdc-calling-all-angels",
    image: "/og/precons/fdc-calling-all-angels?v=1",
    alt: "Le deck Commander officiel Calling All Angels",
  },
  {
    path: "/precons/lines/fdc",
    image: "/og/precons/lines/fdc?v=1.1.1.1.1",
    alt: /^The Commander decks of /,
  },
  {
    path: "/fr/precons/lines/fdc",
    image: "/og/precons/lines/fdc?v=1.1.1.1.1",
    alt: /^Les decks Commander de /,
  },
] as const;

for (const link of PRECON_LINKS) {
  test(`a link to ${link.path} previews with an image of its own`, async ({
    page,
    request,
  }) => {
    await page.goto(link.path);

    const address = await page
      .locator('meta[property="og:image"]')
      .getAttribute("content");
    const { pathname, search } = new URL(address ?? "");
    expect(pathname + search).toBe(link.image);
    await expect(page.locator('meta[name="twitter:image"]')).toHaveAttribute(
      "content",
      address ?? ""
    );
    await expect(page.locator('meta[property="og:image:alt"]')).toHaveAttribute(
      "content",
      link.alt
    );

    const image = await request.get(link.image);
    expect(image.status()).toBe(200);
    expect(image.headers()["content-type"]).toBe("image/png");
    expect(image.headers()["cache-control"]).toBe(
      "public, max-age=604800, s-maxage=604800"
    );
    const unknown = await request.get("/og/precons/no-such-deck");
    expect(unknown.status()).toBe(200);
    expect(await image.body()).not.toEqual(await unknown.body());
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
