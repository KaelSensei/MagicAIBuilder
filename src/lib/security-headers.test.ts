// @vitest-environment node
import { readdirSync } from "node:fs";
import { join, sep } from "node:path";
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { describe, it, expect } from "vitest";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaderRules,
  buildSecurityHeaders,
} from "./security-headers";

function directive(csp: string, name: string): string | undefined {
  return csp
    .split(";")
    .map((d) => d.trim())
    .find((d) => d.startsWith(`${name} `) || d === name);
}

describe("buildContentSecurityPolicy", () => {
  const prod = buildContentSecurityPolicy({ isDev: false });

  it("locks the defaults down to the origin", () => {
    expect(directive(prod, "default-src")).toBe("default-src 'self'");
    expect(directive(prod, "object-src")).toBe("object-src 'none'");
    expect(directive(prod, "base-uri")).toBe("base-uri 'self'");
    expect(directive(prod, "frame-ancestors")).toBe("frame-ancestors 'none'");
  });

  it("allows the hosts the browser actually talks to, and nothing wider", () => {
    expect(directive(prod, "connect-src")).toContain("https://api.scryfall.com");
    expect(directive(prod, "connect-src")).toContain("https://*.ingest.sentry.io");
    expect(directive(prod, "connect-src")).toContain("https://vitals.vercel-insights.com");
    expect(directive(prod, "img-src")).toContain("https://cards.scryfall.io");
    expect(directive(prod, "img-src")).toContain("https://svgs.scryfall.io");
    expect(directive(prod, "img-src")).toContain("https://*.googleusercontent.com");
    expect(directive(prod, "form-action")).toContain("https://accounts.google.com");
  });

  it("frames the site's own pages and the players of a primer's two video hosts, and nothing else", () => {
    expect(directive(prod, "frame-src")).toBe(
      "frame-src 'self' https://www.youtube-nocookie.com https://player.twitch.tv"
    );
  });

  it("never allows eval in production", () => {
    expect(directive(prod, "script-src")).not.toContain("'unsafe-eval'");
  });

  it("allows eval only for the dev server, which needs it for fast refresh", () => {
    const dev = buildContentSecurityPolicy({ isDev: true });
    expect(directive(dev, "script-src")).toContain("'unsafe-eval'");
  });

  it("fonts are self-hosted by next/font, so no font host is opened", () => {
    expect(directive(prod, "font-src")).toBe("font-src 'self' data:");
  });
});

describe("buildSecurityHeaders", () => {
  const headers = buildSecurityHeaders({ isDev: false });
  const get = (key: string) => headers.find((h) => h.key === key)?.value;

  it("asserts HSTS for two years with subdomains and preload", () => {
    expect(get("Strict-Transport-Security")).toBe(
      "max-age=63072000; includeSubDomains; preload"
    );
  });

  it("ships the CSP as an enforced header", () => {
    expect(get("Content-Security-Policy")).toBe(buildContentSecurityPolicy({ isDev: false }));
    expect(get("Content-Security-Policy-Report-Only")).toBeUndefined();
  });

  it("keeps the pre-existing hardening headers", () => {
    expect(get("X-Content-Type-Options")).toBe("nosniff");
    expect(get("X-Frame-Options")).toBe("DENY");
    expect(get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(get("Permissions-Policy")).toBe("camera=(), microphone=(), geolocation=()");
  });

  it("isolates the origin with COOP and CORP", () => {
    expect(get("Cross-Origin-Opener-Policy")).toBe("same-origin");
    expect(get("Cross-Origin-Resource-Policy")).toBe("same-origin");
  });

  it("does not send HSTS from the dev server, where there is no TLS to pin", () => {
    const dev = buildSecurityHeaders({ isDev: true });
    expect(dev.find((h) => h.key === "Strict-Transport-Security")).toBeUndefined();
  });
});

/** The headers Next.js puts on an address, matched by its own route matcher. */
async function headersServedAt(path: string): Promise<Headers> {
  const response = await unstable_getResponseFromNextConfig({
    url: `https://site.example${path}`,
    nextConfig: {
      headers: async () =>
        buildSecurityHeaderRules({ isDev: false }).map((rule) => ({
          source: rule.source,
          headers: [...rule.headers],
        })),
    },
  });
  return response.headers;
}

/** An address of every page and route handler under `src/app`, with sample parameters. */
function everyServedAddress(): readonly string[] {
  const root = join(process.cwd(), "src", "app");
  return readdirSync(root, { recursive: true, encoding: "utf8" })
    .map((file) => file.split(sep).join("/"))
    .filter((file) => /(^|\/)(page\.tsx|route\.tsx?)$/.test(file))
    .map((file) =>
      `/${file}`
        .replace(/\/(page|route)\.tsx?$/, "")
        .replace("/[locale]", "/fr")
        .replaceAll(/\/\([^)]+\)/g, "")
        .replaceAll(/\[[^\]]+\]+/g, "sample")
    );
}

const DECK_EMBED = "/embed/deck/sample";
const DECK_IMAGE = "/og/deck/sample";

describe("which pages another site may frame", () => {
  it("lets any site frame the deck embed, and only through the modern header", async () => {
    const headers = await headersServedAt(DECK_EMBED);

    expect(
      directive(headers.get("Content-Security-Policy") ?? "", "frame-ancestors")
    ).toBe("frame-ancestors *");
    expect(headers.has("X-Frame-Options")).toBe(false);
    expect(headers.get("Cross-Origin-Resource-Policy")).toBe("cross-origin");
  });

  it("gives the deck embed no script, no request and no form, whatever its text holds", async () => {
    const headers = await headersServedAt(DECK_EMBED);

    expect(headers.get("Content-Security-Policy")).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'; frame-ancestors *"
    );
  });

  it("keeps the other hardening headers on the deck embed", async () => {
    const headers = await headersServedAt(DECK_EMBED);

    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin"
    );
    expect(headers.get("Strict-Transport-Security")).toContain("max-age=");
  });

  it("keeps every other page and route of the app out of any frame", async () => {
    const addresses = everyServedAddress().filter(
      (address) => address !== DECK_EMBED
    );
    expect(addresses).toContain("/fr/deck/sample");
    expect(addresses).toContain("/embed/discord/deck/sample");

    const framable: string[] = [];
    for (const address of addresses) {
      const headers = await headersServedAt(address);
      const policy = headers.get("Content-Security-Policy") ?? "";
      const refused =
        directive(policy, "frame-ancestors") === "frame-ancestors 'none'" &&
        headers.get("X-Frame-Options") === "DENY";
      if (!refused) framable.push(address);
    }
    expect(framable).toEqual([]);
  });

  it.each([
    "/",
    "/embed",
    "/embed/deck",
    "/embed/deck/sample/edit",
    "/embed/decks/sample",
    "/fr/embed/deck/sample",
    "/deck/embed/deck/sample",
    "/settings/account",
  ])("keeps %s out of any frame", async (path) => {
    const headers = await headersServedAt(path);

    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Content-Security-Policy")).toBe(
      buildContentSecurityPolicy({ isDev: false })
    );
  });
});

describe("what another site's page may load", () => {
  it("opens the deck embed and the deck's image, and no other page or route of the app", async () => {
    const loadable: string[] = [];
    for (const address of everyServedAddress()) {
      const headers = await headersServedAt(address);
      if (headers.get("Cross-Origin-Resource-Policy") !== "same-origin") {
        loadable.push(address);
      }
    }

    expect(new Set(loadable)).toEqual(new Set([DECK_EMBED, DECK_IMAGE]));
  });

  it.each([
    "/og/deck",
    "/og/deck/sample/raw",
    "/og/decks/sample",
    "/fr/og/deck/sample",
    "/og/precons/sample",
    "/og-image.png",
  ])("keeps %s for the site's own pages", async (path) => {
    const headers = await headersServedAt(path);

    expect(headers.get("Cross-Origin-Resource-Policy")).toBe("same-origin");
  });

  it("keeps the other hardening headers on the deck's image", async () => {
    const headers = await headersServedAt(DECK_IMAGE);

    expect(headers.get("Content-Security-Policy")).toBe(
      buildContentSecurityPolicy({ isDev: false })
    );
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Strict-Transport-Security")).toContain("max-age=");
  });
});
