import { afterEach, describe, it, expect, vi } from "vitest";
import {
  alternatesFor,
  buildAlternates,
  hreflangPaths,
  localePath,
  siteUrl,
} from "./alternates";

/**
 * Canonical and hreflang construction.
 *
 * Two locales are served from the same paths, English at the root and French
 * behind a prefix. Without hreflang a search engine has to guess that `/decks`
 * and `/fr/decks` are the same page in two languages; guessing wrong means one
 * of them is treated as duplicate content and dropped.
 *
 * The failure mode that matters most here is a canonical pointing somewhere
 * other than the page it sits on. A canonical is an instruction, not a hint —
 * telling Google that every deck page is really the homepage would remove the
 * whole catalogue from the index. So `localePath` is asserted path by path
 * rather than trusted to be obvious.
 */

describe("localePath", () => {
  it("serves the default locale from the root, with no prefix", () => {
    expect(localePath("en", "/")).toBe("/");
    expect(localePath("en", "/decks")).toBe("/decks");
  });

  it("prefixes every non-default locale", () => {
    expect(localePath("fr", "/")).toBe("/fr");
    expect(localePath("fr", "/decks")).toBe("/fr/decks");
  });

  it("keeps nested paths intact", () => {
    expect(localePath("en", "/commanders/atraxa/decks")).toBe(
      "/commanders/atraxa/decks"
    );
    expect(localePath("fr", "/commanders/atraxa/decks")).toBe(
      "/fr/commanders/atraxa/decks"
    );
  });
});

describe("hreflangPaths", () => {
  it("maps each served locale and x-default to its root-relative path", () => {
    expect(hreflangPaths("/u/kael")).toEqual({
      en: "/u/kael",
      fr: "/fr/u/kael",
      "x-default": "/u/kael",
    });
  });

  it("is the set page metadata declares, whatever the page's own locale", () => {
    expect(buildAlternates("fr", "/u/kael").languages).toEqual(
      hreflangPaths("/u/kael")
    );
  });
});

describe("buildAlternates", () => {
  it("points the canonical at the page it is placed on, not at the root", () => {
    expect(buildAlternates("fr", "/decks").canonical).toBe("/fr/decks");
    expect(buildAlternates("en", "/decks").canonical).toBe("/decks");
  });

  it("lists every served locale for the same path", () => {
    const { languages } = buildAlternates("en", "/decks");

    expect(languages).toMatchObject({ en: "/decks", fr: "/fr/decks" });
  });

  it("names a default for readers whose language is neither", () => {
    const { languages } = buildAlternates("fr", "/decks");

    expect(languages?.["x-default"]).toBe("/decks");
  });

  it("does not advertise a dormant locale", () => {
    const { languages } = buildAlternates("en", "/");

    expect(Object.keys(languages ?? {}).sort()).toEqual([
      "en",
      "fr",
      "x-default",
    ]);
  });
});

describe("siteUrl", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // Every canonical, hreflang, sitemap entry and link preview image is built
  // on this address. On 2026-12-20 production had no `NEXT_PUBLIC_BASE_URL`
  // and named `magicaibuilder.com`, a domain nobody has registered (D-02).
  it.each([
    ["unset", undefined],
    ["empty", ""],
    ["blank", "  "],
  ])(
    "names the site that answers when the base URL is %s",
    (_case, configured) => {
      vi.stubEnv("NEXT_PUBLIC_BASE_URL", configured);

      expect(siteUrl()).toBe("https://magic-ai-builder.vercel.app");
    }
  );

  it("names the configured site, such as a domain the owner registers", () => {
    vi.stubEnv("NEXT_PUBLIC_BASE_URL", "https://decks.example.test/");

    expect(siteUrl()).toBe("https://decks.example.test");
  });

  it("returns an absolute origin usable as metadataBase", () => {
    expect(() => new URL(siteUrl())).not.toThrow();
    expect(siteUrl().startsWith("http")).toBe(true);
  });

  it("carries no trailing slash, so joined paths do not double it", () => {
    expect(siteUrl().endsWith("/")).toBe(false);
  });
});

describe("a page whose French is not reviewed yet (I-34 5.3)", () => {
  it("is offered in English alone, and every other page in both languages", () => {
    for (const path of ["/methods", "/help", "/help/import-a-deck"]) {
      expect(hreflangPaths(path)).toEqual({ en: path, "x-default": path });
    }
    expect(Object.keys(hreflangPaths("/help/glossary"))).toEqual([
      "en",
      "fr",
      "x-default",
    ]);
  });
});

describe("alternatesFor", () => {
  it("accepts a served locale segment", () => {
    expect(alternatesFor("fr", "/decks").canonical).toBe("/fr/decks");
  });

  it("falls back to the default rather than throwing on an unroutable segment", () => {
    // `de` has a catalog but is dormant; the middleware never routes it here.
    expect(alternatesFor("de", "/decks").canonical).toBe("/decks");
    expect(alternatesFor("nonsense", "/decks").canonical).toBe("/decks");
  });
});
