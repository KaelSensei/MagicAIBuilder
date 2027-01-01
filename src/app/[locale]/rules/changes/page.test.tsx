/**
 * The "what changed in Commander" page (`/rules/changes`) is public but kept out of search engines'
 * index until its French text has been reviewed (I-48 5.6).
 *
 * `next-intl/server` is replaced because outside a request it throws; the stand-in reads the real
 * catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

// The page reads the session for the player's own decks; `YourDecks.test.tsx` covers that.
vi.mock(import("@/lib/auth/config"), () => ({ auth: vi.fn() }));

import { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

describe("the Commander changes page's metadata", () => {
  it.each([
    ["en", "/rules/changes", "What changed in Commander"],
    ["fr", "/fr/rules/changes", "Ce qui a changé en Commander"],
  ])(
    "asks search engines not to index it, and previews in a chat under its own title, in %s",
    async (locale, url, title) => {
      expect(await generateMetadata(paramsFor(locale))).toMatchObject({
        title,
        robots: { index: false },
        openGraph: { title, url },
        twitter: { title },
      });
    }
  );
});
