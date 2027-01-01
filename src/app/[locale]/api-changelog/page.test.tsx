/**
 * The API changelog page (`/api-changelog`): its title and description in the
 * reader's locale, and what a chat app shows for a link to it.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { expect, it, vi } from "vitest";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

it.each([
  {
    locale: "en",
    url: "/api-changelog",
    title: "Public read API changelog",
    description: "Dated changes to the public read routes under /api/v1.",
  },
  {
    locale: "fr",
    url: "/fr/api-changelog",
    title: "Journal de l’API de lecture publique",
    description:
      "Changements datés des routes de lecture publiques sous /api/v1.",
  },
])(
  "titles and describes the page, and its preview in a chat (I-46 requirement 2.1): $locale",
  async ({ locale, url, title, description }) => {
    expect(
      await generateMetadata({ params: Promise.resolve({ locale }) })
    ).toEqual({
      title,
      description,
      openGraph: expect.objectContaining({ title, description, url }),
      twitter: expect.objectContaining({ title, description }),
    });
  }
);
