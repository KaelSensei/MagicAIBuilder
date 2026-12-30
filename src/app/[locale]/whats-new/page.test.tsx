/**
 * The release notes page (`/whats-new`, I-52 slice 6): its metadata in the
 * reader's language, its feed announced to browsers and feed readers, and the
 * notes it hands its view, in one language.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { ReleaseNotesView } from "@/components/whats-new/ReleaseNotesView";
import { RELEASES } from "@/content/whats-new/releases";
import { localizeReleases } from "@/lib/whats-new/release-note";
import { propsHandedTo } from "@/test/page-tree";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import WhatsNewPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

const LANGUAGES = {
  en: "/whats-new",
  fr: "/fr/whats-new",
  "x-default": "/whats-new",
};

describe("the release notes page's metadata", () => {
  it.each([
    {
      locale: "en",
      title: "What’s new",
      description:
        "What each version of MagicAIBuilder brought to players, in plain words: what is new, better and fixed.",
      canonical: "/whats-new",
    },
    {
      locale: "fr",
      title: "Nouveautés",
      description:
        "Ce que chaque version de MagicAIBuilder a apporté aux joueurs, en mots simples : ce qui est nouveau, mieux ou corrigé.",
      canonical: "/fr/whats-new",
    },
  ])(
    "names the page, its versions and its feed in the reader's language: $locale",
    async ({ locale, title, description, canonical }) => {
      expect(await generateMetadata(paramsFor(locale))).toEqual({
        title,
        description,
        alternates: {
          canonical,
          languages: LANGUAGES,
          types: {
            "application/atom+xml": [
              { url: `/whats-new/feed.xml?locale=${locale}`, title },
            ],
          },
        },
        openGraph: expect.objectContaining({ title: title, url: canonical }),
        twitter: expect.objectContaining({ title: title }),
      });
    }
  );
});

describe("the release notes page", () => {
  it("hands its view every release in the reader's language alone, and that language's feed", async () => {
    const tree = await WhatsNewPage(paramsFor("fr"));

    expect(propsHandedTo(tree, ReleaseNotesView)).toEqual({
      releases: localizeReleases(RELEASES, "fr"),
      feedHref: "/whats-new/feed.xml?locale=fr",
    });
  });
});
