// @vitest-environment node
/**
 * The route hands its query string to `oembedResponse`, whose own suite
 * (`src/lib/seo/oembed-response.test.ts`) covers every answer. Here, one answer
 * of each status, through the site's own database client.
 */
import { expect, it, vi } from "vitest";
import { siteUrl } from "@/lib/seo/alternates";
import { getTranslations } from "@/test/server-intl";

const { mockFindDeck, mockGetTranslations } = vi.hoisted(() => ({
  mockFindDeck: vi.fn(),
  mockGetTranslations: vi.fn(),
}));
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    deck: { findUnique: mockFindDeck },
  });
});

import { GET } from "./route";

mockGetTranslations.mockImplementation(getTranslations);

const ENDPOINT = "https://site.example/oembed";

it("names the author of the public deck a chat app was sent", async () => {
  mockFindDeck.mockResolvedValueOnce({
    user: { name: "Kael Sensei", username: "kael" },
  });
  const query = new URLSearchParams({
    url: `${siteUrl()}/deck/deck-1`,
    format: "json",
  });

  const response = await GET(new Request(`${ENDPOINT}?${query}`));

  expect(response.status).toBe(200);
  expect(response.headers.get("content-type")).toMatch(/^application\/json/);
  expect(await response.json()).toMatchObject({
    author_name: "Kael Sensei",
    author_url: `${siteUrl()}/u/kael`,
  });
});

it("answers 404 in JSON to a request that names no page", async () => {
  const response = await GET(new Request(ENDPOINT));

  expect(response.status).toBe(404);
  expect(await response.json()).toEqual({ error: "Not found" });
});

it("answers 501 to a request for XML", async () => {
  const response = await GET(new Request(`${ENDPOINT}?format=xml`));

  expect(response.status).toBe(501);
});
