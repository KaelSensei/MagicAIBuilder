/**
 * GET /whats-new/feed.xml: the release notes as an Atom feed, in the language
 * asked for (I-52 requirement 1.7).
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs.
 */
import { createTranslator, type Messages } from "next-intl";
import { describe, expect, it, vi } from "vitest";
import { RELEASES } from "@/content/whats-new/releases";
import { testMessages, type TestLocale } from "@/test/intl-catalogs";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { GET } from "./route";

mockGetTranslations.mockImplementation(
  ({ locale, namespace }: { locale: TestLocale; namespace: "whatsNew" }) => {
    const messages: Messages = testMessages(locale);
    return Promise.resolve(createTranslator({ locale, messages, namespace }));
  }
);

async function feedAt(query: string) {
  const response = await GET(
    new Request(`https://site.test/whats-new/feed.xml${query}`)
  );
  const feed = new DOMParser().parseFromString(
    await response.text(),
    "application/xml"
  );
  return { response, feed };
}

describe("GET /whats-new/feed.xml", () => {
  it("answers a well-formed Atom document, kept an hour by the CDN", async () => {
    const { response, feed } = await feedAt("?locale=fr");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe(
      "application/atom+xml; charset=utf-8"
    );
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=0, s-maxage=3600"
    );
    expect(feed.documentElement.localName).toBe("feed");
    expect(feed.querySelectorAll("entry")).toHaveLength(RELEASES.length);
  });

  it.each([
    ["?locale=fr", "fr", "Nouveautés", "Nouveau"],
    ["?locale=en", "en", "What’s new", "New"],
    ["", "en", "What’s new", "New"],
    ["?locale=de", "en", "What’s new", "New"],
  ])("asked for with %j, speaks %s", async (query, language, title, kind) => {
    const { feed } = await feedAt(query);

    expect(feed.documentElement.getAttribute("xml:lang")).toBe(language);
    expect(feed.querySelector("feed > title")?.textContent).toBe(title);
    expect(feed.querySelector("entry > title")?.textContent).toMatch(
      /^Version \d/
    );
    expect(feed.querySelector("content")?.textContent).toContain(
      `<strong>${kind}</strong>`
    );
  });
});
