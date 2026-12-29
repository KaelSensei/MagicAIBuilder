import { NextRequest, NextResponse } from "next/server";
import { describe, expect, it, vi } from "vitest";

/** Header the stubbed locale middleware stamps on every response it serves. */
const { SERVED_BY_LOCALE_MIDDLEWARE } = vi.hoisted(() => ({
  SERVED_BY_LOCALE_MIDDLEWARE: "x-test-served-by-locale-middleware",
}));

// NextAuth's wrapper resolves the session from cookies before calling the
// handler. The tests supply `auth` on the request themselves, so the wrapper is
// reduced to the handler it wraps.
vi.mock("next-auth", () => ({
  default: () => ({ auth: <Handler>(handler: Handler) => handler }),
}));

vi.mock(import("next-intl/middleware"), () => ({
  default: () => () => {
    const response = NextResponse.next();
    response.headers.set(SERVED_BY_LOCALE_MIDDLEWARE, "1");
    return response;
  },
}));

import middleware, { config } from "./middleware";
import { SUPPORTED_LOCALES } from "@/i18n/routing";
import { sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import { manifestPathFor } from "@/lib/pwa/web-app-manifest";

/**
 * Runs the middleware the way a signed-out visitor or a crawler reaches it.
 *
 * @param pathname Request pathname, with or without a locale prefix.
 * @returns The middleware's response.
 */
async function visitSignedOut(pathname: string): Promise<Response | void> {
  const request = Object.assign(
    new NextRequest(`http://localhost:3000${pathname}`),
    { auth: null }
  );

  return middleware(request, { params: Promise.resolve({}) });
}

describe("middleware for a signed-out visitor", () => {
  it("serves the precon catalogue to a signed-out visitor", async () => {
    const response = await visitSignedOut("/precons");

    expect(response?.headers.get(SERVED_BY_LOCALE_MIDDLEWARE)).toBe("1");
  });

  it("serves the rules reference pages in every served locale", async () => {
    const gameChangers = await visitSignedOut("/rules/game-changers");
    const comprehensive = await visitSignedOut("/fr/rules/comprehensive");

    expect(gameChangers?.headers.get(SERVED_BY_LOCALE_MIDDLEWARE)).toBe("1");
    expect(comprehensive?.headers.get(SERVED_BY_LOCALE_MIDDLEWARE)).toBe("1");
  });

  it("sends the private deck list to the localized sign-in page", async () => {
    const response = await visitSignedOut("/fr/decks");
    const location = response?.headers.get("location") ?? "";

    expect(response?.headers.get(SERVED_BY_LOCALE_MIDDLEWARE)).toBeNull();
    expect(new URL(location).pathname).toBe("/fr/auth/signin");
  });

  /**
   * The sign-in form only follows a same-origin path. An absolute URL, even
   * one naming this site, falls back to the deck list, so the page the visitor
   * asked for has to travel as a path.
   */
  it("hands sign-in the requested page as a path the form will follow", async () => {
    const response = await visitSignedOut("/fr/collection?view=list");
    const location = new URL(response?.headers.get("location") ?? "");
    const callbackUrl = location.searchParams.get("callbackUrl");

    expect(callbackUrl).toBe("/fr/collection?view=list");
    expect(sanitizeCallbackUrl(callbackUrl)).toBe("/fr/collection?view=list");
  });

  // I-113 slice 2: nobody but its owner sees a project.
  it.each(["/projects", "/fr/projects/project-1"])(
    "sends a visitor of %s to sign in",
    async (path) => {
      const response = await visitSignedOut(path);
      const location = new URL(response?.headers.get("location") ?? "");

      expect(location.pathname).toMatch(/\/auth\/signin$/);
      expect(location.searchParams.get("callbackUrl")).toBe(path);
    }
  );

  // I-56 slice 1: nobody but its owner sees a wanted list.
  it("sends a visitor of the wanted list to sign in", async () => {
    const response = await visitSignedOut("/en/collection/wanted");
    const location = new URL(response?.headers.get("location") ?? "");

    expect(location.pathname).toBe("/en/auth/signin");
    expect(location.searchParams.get("callbackUrl")).toBe(
      "/en/collection/wanted"
    );
  });
});

// I-61 requirement 5.4.
describe("middleware for a player who signed in with a leaked password", () => {
  async function visit(pathname: string) {
    const request = Object.assign(
      new NextRequest(`http://localhost:3000${pathname}`),
      {
        auth: {
          user: { id: "ada" },
          expires: "2099-01-01T00:00:00.000Z",
          passwordChangeDue: true as const,
        },
      }
    );
    return middleware(request, { params: Promise.resolve({}) });
  }

  it.each([
    "/decks",
    "/",
    "/deck/deck-1",
    "/settings/security",
    "/builder/guest",
  ])(
    "sends %s to the change of password, which leads back to it",
    async (page) => {
      const response = await visit(page);
      const location = new URL(response?.headers.get("location") ?? "");

      expect(location.pathname).toBe("/en/auth/change-password");
      expect(
        sanitizeCallbackUrl(location.searchParams.get("callbackUrl"))
      ).toBe(page);
    }
  );

  it("keeps the language and the page's own parameters", async () => {
    const response = await visit("/fr/collection?view=list");
    const location = new URL(response?.headers.get("location") ?? "");

    expect(location.pathname).toBe("/fr/auth/change-password");
    expect(location.searchParams.get("callbackUrl")).toBe(
      "/fr/collection?view=list"
    );
  });

  it.each([
    "/auth/change-password",
    "/fr/auth/change-password",
    "/auth/signin",
    "/report-problem",
  ])("opens %s", async (page) => {
    const response = await visit(page);

    expect(response?.headers.get(SERVED_BY_LOCALE_MIDDLEWARE)).toBe("1");
  });
});

/**
 * Which paths the middleware runs on.
 *
 * The deck image at `/og/deck/{id}` is fetched by link-preview crawlers, which
 * never carry a session. Run through the middleware, it would be redirected to
 * sign-in; and next-intl, which serves English without a prefix, would rewrite
 * it to `/en/og/...`, a path no route answers. So it is kept out of the matcher,
 * like `/api`.
 *
 * Next compiles each matcher with path-to-regexp. These patterns hold no named
 * parameter, so the same string read as a regular expression matches the same
 * paths.
 *
 * @param pathname Request pathname.
 * @returns Whether the matcher sends that path through the middleware.
 */
function runsMiddleware(pathname: string): boolean {
  return config.matcher.some((pattern) =>
    new RegExp(`^${pattern}$`).test(pathname)
  );
}

describe("middleware matcher", () => {
  it("leaves the deck image to signed-out crawlers", () => {
    expect(runsMiddleware("/og/deck/deck-1")).toBe(false);
  });

  it("leaves the default link preview image to signed-out crawlers", () => {
    expect(runsMiddleware("/og-image.png")).toBe(false);
  });

  it("leaves the Discord component embed to signed-out chat apps", () => {
    expect(runsMiddleware("/embed/discord/deck/deck-1")).toBe(false);
  });

  it("leaves the deck embed to readers of other sites, who have no session here", () => {
    expect(runsMiddleware("/embed/deck/deck-1")).toBe(false);
  });

  it("still runs on a page that merely starts with embed", () => {
    expect(runsMiddleware("/embeds")).toBe(true);
    expect(runsMiddleware("/fr/embed/discord/deck/deck-1")).toBe(true);
  });

  it("leaves the offline page alone: it is one file for everyone, saved on devices", () => {
    expect(runsMiddleware("/offline/en")).toBe(false);
    expect(runsMiddleware("/offline/fr")).toBe(false);
    expect(runsMiddleware("/offline-sw.js")).toBe(false);
  });

  it("still runs on a page that merely starts with offline", () => {
    expect(runsMiddleware("/offline")).toBe(true);
    expect(runsMiddleware("/fr/offline/en")).toBe(true);
  });

  it("leaves the oEmbed endpoint to signed-out chat apps", () => {
    expect(runsMiddleware("/oembed")).toBe(false);
  });

  it("still runs on a page that merely starts with oembed, or sits below it", () => {
    expect(runsMiddleware("/oembeds")).toBe(true);
    expect(runsMiddleware("/oembed-help")).toBe(true);
    expect(runsMiddleware("/oembed/help")).toBe(true);
    expect(runsMiddleware("/fr/oembed")).toBe(true);
  });

  it("still runs on pages, including ones that merely start with og", () => {
    expect(runsMiddleware("/deck/deck-1")).toBe(true);
    expect(runsMiddleware("/fr/deck/deck-1")).toBe(true);
    expect(runsMiddleware("/ogre")).toBe(true);
  });

  // I-117: `/api-changelog` answered 404 in English, whose address has no locale prefix.
  it("still runs on a page that merely starts with api", () => {
    expect(runsMiddleware("/api-changelog")).toBe(true);
    expect(runsMiddleware("/fr/api-changelog")).toBe(true);
  });

  it("still skips the API and static files", () => {
    expect(runsMiddleware("/api")).toBe(false);
    expect(runsMiddleware("/api/deck/deck-1")).toBe(false);
    expect(runsMiddleware("/og-image.svg")).toBe(false);
  });

  it("leaves the install manifest and its icons to signed-out visitors", () => {
    expect(runsMiddleware("/manifest.webmanifest")).toBe(false);
    expect(runsMiddleware("/icons/icon-192.png")).toBe(false);
    expect(runsMiddleware("/icons/icon-512-maskable.png")).toBe(false);
    expect(runsMiddleware("/icons/apple-touch-icon.png")).toBe(false);
  });

  /**
   * next-intl would rewrite `/fr/manifest.webmanifest` to a page path no
   * route answers, and a protected-page check would send it to sign-in.
   */
  it("leaves every served locale's install manifest to signed-out visitors", () => {
    const paths = SUPPORTED_LOCALES.map(manifestPathFor);

    expect(paths).toContain("/fr/manifest.webmanifest");
    for (const path of paths) {
      expect(runsMiddleware(path), path).toBe(false);
    }
  });
});
