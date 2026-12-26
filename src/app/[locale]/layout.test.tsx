import { existsSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getMessages, setRequestLocale } from "next-intl/server";
import { describe, expect, it, vi } from "vitest";

/** The part of a `next/font/local` call these tests read. */
type LocalFontRequest = {
  readonly src: string | readonly { readonly path: string }[];
  readonly variable?: string;
};

/** Every font the layout asked a loader for, recorded when it loads. */
const fontLoaders = vi.hoisted(() => {
  const googleRequests: string[] = [];
  const localRequests: LocalFontRequest[] = [];
  // What a loader returns. The layout reads only `variable`.
  const loadedFont = { variable: "", className: "", style: { fontFamily: "" } };
  return { googleRequests, localRequests, loadedFont };
});

// A tripwire for Google Fonts. A call to one of the three fonts the layout
// used is recorded, and the test below names it. Any other Google font is
// missing from this mock, so importing it fails the whole file.
vi.mock(import("next/font/google"), () => {
  const font = (name: string) => () => {
    fontLoaders.googleRequests.push(name);
    return fontLoaders.loadedFont;
  };
  return {
    Geist: font("Geist"),
    Geist_Mono: font("Geist_Mono"),
    Inter: font("Inter"),
  };
});
vi.mock(import("next/font/local"), () => ({
  default: (request: LocalFontRequest) => {
    fontLoaders.localRequests.push(request);
    return fontLoaders.loadedFont;
  },
}));
vi.mock(import("@vercel/speed-insights/next"), () => ({
  SpeedInsights: () => null,
}));
vi.mock("next-intl/server", () => import("@/test/server-intl"));
vi.mock("./providers", () => ({
  Providers: ({ children }: { children: ReactNode }) => children,
}));

import { GET as englishManifest } from "@/app/manifest.webmanifest/route";
import { testMessages } from "@/test/intl-catalogs";
import { fileBasedManifestLink } from "@/test/next-file-metadata";
import { colourAt, readPng } from "@/test/png";
import LocaleLayout, { generateMetadata, viewport } from "./layout";
import { GET as localeManifest } from "./manifest.webmanifest/route";

/**
 * The layout's title and description are what every page without its own
 * shows — the home page first among them. They were one English object, so
 * `/fr` was titled and described in English.
 */

it("titles and describes the site in English at the root", async () => {
  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "en" }),
  });

  expect(metadata).toMatchObject({
    title: {
      default: "MagicAIBuilder: Commander Deck Builder",
      template: "%s | MagicAIBuilder",
    },
    description:
      "Build Commander decks with live bracket scoring, AI suggestions, and Scryfall integration.",
    openGraph: {
      title: "MagicAIBuilder: Commander Deck Builder",
      description:
        "Build Commander decks with live bracket scoring, AI suggestions, and Scryfall integration.",
    },
  });
});

it("titles and describes the site in French under /fr", async () => {
  const metadata = await generateMetadata({
    params: Promise.resolve({ locale: "fr" }),
  });

  expect(metadata).toMatchObject({
    title: {
      default: "MagicAIBuilder : créateur de decks Commander",
      template: "%s | MagicAIBuilder",
    },
    description:
      "Créez des decks Commander avec l’estimation du bracket en direct, des suggestions par IA et l’intégration de Scryfall.",
    openGraph: {
      title: "MagicAIBuilder : créateur de decks Commander",
      description:
        "Créez des decks Commander avec l’estimation du bracket en direct, des suggestions par IA et l’intégration de Scryfall.",
    },
  });
});

/**
 * A chat app shows this image for a link to any page without one of its own:
 * the home page, a profile, a commander's decks. It was an SVG, which Discord
 * does not read, so those links showed no image (I-46 requirements 2.2, 2.4;
 * https://docs.discord.com/developers/link-previews/overview, as read for the
 * I-46 spec, 2026-11-09).
 */
describe("default link preview image", () => {
  it.each(["en", "fr"])(
    "is a PNG of the size the %s pages declare, because Discord reads no SVG",
    async (locale) => {
      const { openGraph } = await generateMetadata({
        params: Promise.resolve({ locale }),
      });

      expect(openGraph?.images).toEqual([
        { url: "/og-image.png", width: 1200, height: 630 },
      ]);
      expect(readPng("public/og-image.png")).toMatchObject({
        width: 1200,
        height: 630,
      });
    }
  );

  /**
   * WhatsApp wants an image under 600 KB (I-46 requirement 2.2;
   * https://developers.facebook.com/documentation/business-messaging/whatsapp/link-previews/,
   * as read for the I-46 spec, 2026-11-09).
   */
  it("weighs less than the 600 KB WhatsApp accepts", () => {
    expect(statSync("public/og-image.png").size).toBeLessThan(600_000);
  });

  /**
   * The same mark as `favicon.svg` and the install icons: an untapped card
   * beside a tapped one. The tapped card is shorter, so the ground shows above
   * it while both cards are filled on the same baseline.
   */
  it("draws the untapped and the tapped card of the logo on the dark ground", () => {
    const image = readPng("public/og-image.png");

    expect(colourAt(image, 101, 88)).toBe("#eceded");
    expect(colourAt(image, 160, 88)).toBe("#0e0f10");
    expect(colourAt(image, 101, 118)).toBe("#eceded");
    expect(colourAt(image, 160, 118)).toBe("#eceded");
  });
});

/**
 * The page links the install manifest of its own locale, with its text read
 * from that locale's catalogue (ADR 0008).
 */
describe("install manifest", () => {
  /**
   * What a browser receives when it fetches the manifest a page links.
   *
   * @param href The `manifest` the page's metadata links.
   * @param locale The locale of that page.
   * @returns The manifest served at that address, checked to be served as
   *   `application/manifest+json`.
   */
  async function manifestServedAt(
    href: unknown,
    locale: string
  ): Promise<unknown> {
    const response = await routeAnswering(href, locale);
    expect(response.headers.get("content-type")).toBe(
      "application/manifest+json"
    );
    const manifest: unknown = await response.json();
    return manifest;
  }

  /**
   * The answer of the route handler that serves `href`: the English route
   * for `/manifest.webmanifest`, the `[locale]` route for a prefixed one.
   */
  function routeAnswering(href: unknown, locale: string): Promise<Response> {
    if (href === "/manifest.webmanifest") return englishManifest();
    expect(href).toBe(`/${locale}/manifest.webmanifest`);
    return localeManifest(new Request(`http://localhost${String(href)}`), {
      params: Promise.resolve({ locale }),
    });
  }

  it("links a French page to a manifest named, described and with shortcuts in French", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "fr" }),
    });

    expect(metadata.manifest).toBe("/fr/manifest.webmanifest");
    expect(await manifestServedAt(metadata.manifest, "fr")).toMatchObject({
      lang: "fr",
      name: "MagicAIBuilder",
      short_name: "MagicAI",
      description:
        "Construisez des decks Commander, avec un bracket que vous pouvez vérifier.",
      start_url: "/fr",
      shortcuts: [
        { name: "Bibliothèque de decks", url: "/fr/decks" },
        { name: "Nouveau deck", url: "/fr/decks" },
        { name: "Collection", url: "/fr/collection" },
      ],
    });
  });

  /**
   * Next links a file-based manifest from every page, over the layout's own
   * link. A production build served `/fr` with the English
   * `/manifest.webmanifest` while `generateMetadata` returned the French one
   * (QA of the #2004 review fixes, 2026-11-29).
   */
  it("keeps the layout's link the only one: Next finds no file-based manifest to put over it", async () => {
    expect(await fileBasedManifestLink()).toBeUndefined();
    expect(await fileBasedManifestLink("[locale]")).toBeUndefined();
  });

  it("links an English page to /manifest.webmanifest, which is in English", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en" }),
    });

    expect(metadata.manifest).toBe("/manifest.webmanifest");
    expect(await manifestServedAt(metadata.manifest, "en")).toMatchObject({
      lang: "en",
      name: "MagicAIBuilder",
      short_name: "MagicAI",
      description: "Build Commander decks with a bracket you can check.",
      start_url: "/",
      shortcuts: [
        { name: "Deck library", url: "/decks" },
        { name: "New deck", url: "/decks" },
        { name: "Collection", url: "/collection" },
      ],
    });
  });
});

/**
 * The page draws edge to edge with `viewport-fit=cover`, in an installed app
 * and in a Safari tab, under the notch and the home indicator; `globals.css`
 * keeps the content clear: the body pads by the side insets, and the top and
 * bottom bars by their edge's inset (I-40 requirement 2.1). Until slice 2 the
 * viewport left cover out, because nothing padded yet.
 */
describe("installed app on an iPhone", () => {
  it("draws edge to edge, so the bars can pad by the safe-area insets", () => {
    expect(viewport).toMatchObject({ viewportFit: "cover" });
  });

  it("keeps the status bar opaque, so the page starts below it", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ locale: "en" }),
    });

    expect(metadata.appleWebApp).toEqual({
      title: "MagicAIBuilder",
      statusBarStyle: "default",
    });
  });
});

/**
 * `next/font/google` downloaded every font from Google Fonts during
 * `next build`. When Google answered with CSS it could not parse, the build
 * failed with "TypeError: Cannot read properties of null (reading '1')" in
 * CI and in the pre-push E2E gate (backlog row 54). The fonts are committed
 * files now, so a build reads them from disk.
 */
describe("fonts", () => {
  // `next/font/local` reads each path from the file that asks for it.
  const fontsFolder = join(process.cwd(), "src", "app");
  const globalsCss = readFileSync(
    join(process.cwd(), "src", "styles", "globals.css"),
    "utf8"
  );

  it("asks Google Fonts for nothing, so no build depends on Google's answer", () => {
    expect(fontLoaders.googleRequests).toEqual([]);
  });

  it("loads every font from a file committed to the repository", () => {
    const paths = fontLoaders.localRequests.flatMap(({ src }) =>
      typeof src === "string" ? [src] : src.map(({ path }) => path)
    );

    expect(paths).not.toEqual([]);
    for (const path of paths) {
      expect(existsSync(join(fontsFolder, path)), path).toBe(true);
    }
  });

  it("defines every font variable the global stylesheet uses", () => {
    const used = [...globalsCss.matchAll(/var\((--font-[\w-]+)\)/g)].map(
      ([, variable]) => variable
    );
    const defined = fontLoaders.localRequests.map(({ variable }) => variable);

    expect(used).not.toEqual([]);
    expect(defined).toEqual(expect.arrayContaining(used));
  });
});

/**
 * Every page opens with a link past the header, so a keyboard player does not
 * tab through the navigation on each one (I-24 bundle 6, WCAG 2.4.1).
 */
describe("skip link", () => {
  /** The body the layout serves around a page, in one locale. */
  async function servedBody(locale: string): Promise<HTMLElement> {
    const html = renderToStaticMarkup(
      await LocaleLayout({
        children: (
          <>
            <header>
              <button type="button">Menu</button>
            </header>
            <main id="main-content">Page</main>
          </>
        ),
        params: Promise.resolve({ locale }),
      })
    );
    const page = new DOMParser().parseFromString(html, "text/html");
    return document.importNode(page.body, true);
  }

  it.each([
    { locale: "en", text: "Skip to content" },
    { locale: "fr", text: "Aller au contenu" },
  ])(
    "is the first control of a page and leads to its main content ($locale)",
    async ({ locale, text }) => {
      const body = await servedBody(locale);

      const first = body.querySelector("a, button, input");
      expect(first).toHaveTextContent(text);
      expect(body.querySelector(first?.getAttribute("href") ?? "")).toBe(
        body.querySelector("main")
      );
    }
  );

  it("stays out of sight until the keyboard reaches it", async () => {
    const body = await servedBody("en");

    expect(body.querySelector("a")).toHaveClass("not-focus:sr-only");
  });
});

/**
 * An address the middleware leaves alone and no file answers, such as
 * `/sw.js`, reaches this layout with `sw.js` as its locale. Next.js renders the
 * page beside the layout, so the page runs although the layout answers "not
 * found". With no locale set, a server component's `useTranslations` read the
 * request headers, which a statically generated route may not do, and `/sw.js`
 * answered 500 (production, 2026-12-25).
 */
describe("an address whose first segment is no served locale", () => {
  it("is not found, and leaves the page beside it a locale to read its texts in", async () => {
    // Another language than the expected one, so the layout has to set it.
    setRequestLocale("fr");

    await expect(
      LocaleLayout({
        children: null,
        params: Promise.resolve({ locale: "sw.js" }),
      })
    ).rejects.toMatchObject({ digest: "NEXT_HTTP_ERROR_FALLBACK;404" });

    expect(await getMessages()).toEqual(testMessages("en"));
  });
});
