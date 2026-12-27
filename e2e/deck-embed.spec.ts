/**
 * A public deck shown in an article of another site (I-36 slice 3), in a real
 * browser: the code the dialog gives is pasted, unchanged, in a page of another
 * origin, and the browser applies the framing headers and the page's policy.
 *
 * The article comes from a small server the test starts on `127.0.0.1`, and the
 * frame in it from the app on `localhost`: two sites for the browser, as with a
 * blog. A page made up with `page.route` would not do: Chromium does not count
 * it as local, and blocks its frame of a local address
 * (`ERR_BLOCKED_BY_LOCAL_NETWORK_ACCESS_CHECKS`, seen 2026-12-26).
 *
 * @module e2e/deck-embed
 */
import { createServer } from "node:http";
import type { Page, Request, TestInfo } from "@playwright/test";
import { THEME_STORAGE_KEY } from "@/lib/theme/preference";
import { expect, test as base } from "./fixtures";
import {
  publishDeckThroughApi,
  suppressOnboarding,
  type DeckSeed,
} from "./helpers";

/** Names by category: enough for several columns, one long, one with markup's characters. */
const CARDS_BY_CATEGORY = {
  creature: [
    "Asmoranomardicadaistinaculdacar",
    "Birds of Paradise",
    "Evolution Sage",
    "Kami of Whispered Hopes",
    "Tekuthal, Inquiry Dominus",
  ],
  planeswalker: [
    "Teferi, Temporal Archmage",
    "Tezzeret the Seeker",
    "Vraska, Betrayal's Sting",
  ],
  ramp: ["Arcane Signet", "Cultivate", "Sol Ring", "Three Visits"],
  draw: ["Mystic Remora", "Rhystic Study"],
  removal: ["Assassin's Trophy", "Swords to Plowshares", "Vindicate"],
  land: ["Breeding Pool", "Command Tower", "Exotic Orchard"],
} as const;

function cardId(index: number): string {
  return `00000000-0000-4000-8000-${String(700_000 + index).padStart(12, "0")}`;
}

const DECK: DeckSeed = {
  name: `Atraxa & friends, "v2"`,
  cards: [
    {
      scryfallId: cardId(0),
      name: "Atraxa, Praetors' Voice",
      category: "commander",
      isCommander: true,
    },
    ...Object.entries(CARDS_BY_CATEGORY)
      .flatMap(([category, names]) => names.map((name) => ({ category, name })))
      .map((card, index) => ({ ...card, scryfallId: cardId(index + 1) })),
    {
      scryfallId: cardId(99),
      name: "Forest",
      typeLine: "Basic Land — Forest",
      category: "land",
      quantity: 7,
    },
  ],
};

/** Another site, whose one article holds whatever code is pasted in it. */
interface OtherSite {
  /** Pastes `code` in the article and opens it; answers the article's address. */
  readonly openArticle: (code: string) => Promise<string>;
}

const test = base.extend<{ readonly otherSite: OtherSite }>({
  otherSite: async ({ page }, provide) => {
    let pasted = "";
    const server = createServer((_request, response) => {
      response.setHeader("Content-Type", "text/html; charset=utf-8");
      response.end(
        `<!doctype html><html lang="fr"><meta name="viewport" content="width=device-width"><link rel="icon" href="data:,"><title>Mon article</title><body style="max-width:44rem;margin:1rem auto;padding:0 1rem;font-family:serif"><h1>Mon article</h1><p>Voici la liste de mon deck.</p>${pasted}</body></html>`
      );
    });
    await new Promise<void>((listening) => {
      server.listen(0, "127.0.0.1", listening);
    });
    const address = server.address();
    if (address === null || typeof address === "string") {
      throw new Error("the other site has no port");
    }
    const articleUrl = `http://127.0.0.1:${address.port}/article`;

    await provide({
      openArticle: async (code) => {
        pasted = code;
        await page.goto(articleUrl);
        return articleUrl;
      },
    });
    server.closeAllConnections();
    server.close();
  },
});

async function saveShot(
  page: Page,
  testInfo: TestInfo,
  name: string
): Promise<void> {
  await page.screenshot({ path: testInfo.outputPath(`${name}.png`) });
}

test.describe("a deck embedded in another site", () => {
  test("the code from the deck's page shows the deck in an article of another origin, and follows nobody", async ({
    page,
    context,
    request,
    seededDeck,
    otherSite,
    baseURL,
  }) => {
    const deckId = await seededDeck.create(DECK);
    await publishDeckThroughApi(request, deckId);
    await context.grantPermissions(["clipboard-read", "clipboard-write"], {
      origin: baseURL,
    });

    await page.goto(`/fr/deck/${deckId}`);
    const embedButton = page.getByRole("button", { name: "Intégrer" });
    const dialog = page.getByRole("dialog", { name: "Intégrer ce deck" });
    // The page arrives drawn by the server: a press can land before React listens.
    await expect(async () => {
      await embedButton.click();
      await expect(dialog).toBeVisible({ timeout: 2_000 });
    }).toPass();
    await dialog.getByRole("button", { name: "Clair" }).click();
    await expect(
      dialog.frameLocator("iframe").getByRole("heading", { level: 1 })
    ).toHaveText(DECK.name);
    await dialog.getByRole("button", { name: "Copier le code" }).click();
    await expect(dialog.getByRole("status")).toHaveText("Code copié");
    const code = await page.evaluate(() => navigator.clipboard.readText());
    await page.keyboard.press("Escape");
    await expect(embedButton).toBeFocused();

    await context.clearCookies();
    const requested: string[] = [];
    page.on("request", (sent: Request) => requested.push(sent.url()));
    const articleUrl = await otherSite.openArticle(code);

    const embed = page.frameLocator("iframe");
    await expect(embed.getByRole("heading", { level: 1 })).toHaveText(
      DECK.name
    );
    await expect(
      embed.getByRole("listitem").filter({ hasText: "Forest" })
    ).toHaveText("7 Forest");
    await expect(
      embed.getByRole("heading", { name: "Commandant 1" })
    ).toBeVisible();

    expect(new URL(articleUrl).origin).not.toBe(baseURL);
    // The article and the embed's one document: no script, image, font or third party.
    expect(requested).toEqual([
      articleUrl,
      `${baseURL}/embed/deck/${deckId}?theme=light&lang=fr`,
    ]);
    expect(await context.cookies()).toEqual([]);

    // The way back is in view without scrolling the frame, and leaves the article open.
    const back = embed.getByRole("link", { name: /Voir sur MagicAIBuilder/ });
    await expect(back).toBeInViewport();
    await expect(back).toHaveAttribute(
      "href",
      new RegExp(`/fr/deck/${deckId}$`)
    );
    await expect(back).toHaveAttribute("target", "_blank");
  });

  test("the deck's own page still refuses another site's frame", async ({
    page,
    request,
    seededDeck,
    otherSite,
    baseURL,
  }) => {
    const deckId = await seededDeck.create(DECK);
    await publishDeckThroughApi(request, deckId);
    const refusals: string[] = [];
    page.on("console", (message) => refusals.push(message.text()));

    await otherSite.openArticle(
      `<iframe src="${baseURL}/deck/${deckId}"></iframe>`
    );

    await expect
      .poll(() => refusals.join("\n"))
      .toMatch(/frame-ancestors 'none'|X-Frame-Options/);
    await expect(page.frameLocator("iframe").getByText(DECK.name)).toHaveCount(
      0
    );
  });

  test("an article shows the deck's image, and the browser still refuses the site's other images", async ({
    page,
    request,
    seededDeck,
    otherSite,
    baseURL,
  }, testInfo) => {
    const deckId = await seededDeck.create(DECK);
    await publishDeckThroughApi(request, deckId);

    await otherSite.openArticle(
      `<img src="${baseURL}/og/deck/${deckId}" alt="Mon deck" style="max-width:100%"><img src="${baseURL}/og-image.png" alt="Le site">`
    );

    /** The width of the picture the browser holds: 0 when it refused the file. */
    const loadedWidth = (alt: string) =>
      page
        .getByAltText(alt)
        .evaluate((image) =>
          image instanceof HTMLImageElement && image.complete
            ? image.naturalWidth
            : null
        );
    await expect.poll(() => loadedWidth("Mon deck")).toBe(1200);
    await expect.poll(() => loadedWidth("Le site")).toBe(0);
    await saveShot(page, testInfo, "deck-image-in-an-article");
  });

  test("a deck turned private gives the answer of a deck that never was", async ({
    request,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(DECK);
    const hidden = await request.get(`/embed/deck/${deckId}`);
    await publishDeckThroughApi(request, deckId);
    const shown = await request.get(`/embed/deck/${deckId}`);
    await request.patch(`/api/decks/${deckId}`, { data: { isPublic: false } });
    const hiddenAgain = await request.get(`/embed/deck/${deckId}`);
    const missing = await request.get("/embed/deck/no-such-deck");

    expect(shown.status()).toBe(200);
    expect(shown.headers()["cache-control"]).toBe(
      "public, max-age=60, s-maxage=60"
    );
    expect(shown.headers()["set-cookie"]).toBeUndefined();
    expect(shown.headers()["x-frame-options"]).toBeUndefined();
    expect(shown.headers()["x-robots-tag"]).toBe("noindex");
    const neutral = await missing.text();
    expect(missing.status()).toBe(404);
    for (const answer of [hidden, hiddenAgain]) {
      expect(answer.status()).toBe(404);
      expect(await answer.text()).toBe(neutral);
    }
  });

  for (const width of [1280, 360]) {
    test(`the embed, its neutral page and the dialog fit ${width} px in both themes`, async ({
      page,
      request,
      seededDeck,
      otherSite,
      baseURL,
    }, testInfo) => {
      const deckId = await seededDeck.create(DECK);
      await publishDeckThroughApi(request, deckId);
      await page.setViewportSize({ width, height: 800 });

      for (const theme of ["light", "dark"] as const) {
        const address = `/embed/deck/${deckId}?theme=${theme}&lang=fr`;
        await otherSite.openArticle(
          `<iframe src="${baseURL}${address}" width="100%" height="480" style="border:0"></iframe>`
        );
        const embed = page.frameLocator("iframe");
        await expect(embed.getByRole("heading", { level: 1 })).toBeVisible();
        const overflow = await embed
          .locator("html")
          .evaluate((root) => root.scrollWidth - root.clientWidth);
        expect(overflow).toBe(0);
        await saveShot(page, testInfo, `embed-${theme}-${width}`);

        await page.goto(address);
        await saveShot(page, testInfo, `embed-alone-${theme}-${width}`);
        await page.goto(`/embed/deck/no-such-deck?theme=${theme}&lang=fr`);
        await saveShot(page, testInfo, `unavailable-${theme}-${width}`);

        await page.emulateMedia({ colorScheme: theme });
        await page.addInitScript(
          ([key, mode]) => {
            try {
              window.localStorage.setItem(
                key,
                JSON.stringify({ state: { theme: mode, preference: mode } })
              );
            } catch {
              // A sandboxed frame has no storage, and needs none.
            }
          },
          [THEME_STORAGE_KEY, theme]
        );
        await page.goto(`/fr/deck/${deckId}`);
        const dialog = page.getByRole("dialog", { name: "Intégrer ce deck" });
        await expect(async () => {
          await page.getByRole("button", { name: "Intégrer" }).click();
          await expect(dialog).toBeVisible({ timeout: 2_000 });
        }).toPass();
        await expect(
          dialog.frameLocator("iframe").getByRole("heading", { level: 1 })
        ).toBeVisible();
        const copy = dialog.getByRole("button", { name: "Copier le code" });
        await copy.scrollIntoViewIfNeeded();
        await expect(copy).toBeInViewport();
        await saveShot(page, testInfo, `dialog-${theme}-${width}`);
      }
    });
  }

  test("the owner takes the code from the share menu once the deck is public", async ({
    page,
    request,
    seededDeck,
  }) => {
    const deckId = await seededDeck.create(DECK);
    await suppressOnboarding(page);
    await page.goto(`/builder/${deckId}`);
    await page
      .getByRole("link", { name: "Back to my decks" })
      .waitFor({ state: "visible" });

    const openFromMenu = async () => {
      await page.getByRole("button", { name: "Share", exact: true }).click();
      await page.getByRole("button", { name: "Embed this deck" }).click();
    };
    const dialog = page.getByRole("dialog", { name: "Embed this deck" });
    await openFromMenu();
    await expect(dialog.getByText(/This deck is private/)).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();

    await publishDeckThroughApi(request, deckId);
    await openFromMenu();
    await expect(
      dialog.getByRole("textbox", { name: "Code to paste" })
    ).toHaveValue(new RegExp(`/embed/deck/${deckId}\\?theme=auto&amp;lang=en`));
  });
});
