/**
 * The install help page (`/install`, I-40 slice 3): its title and
 * description in the reader's locale, like the other fixed pages, and the
 * help it renders under the app header.
 *
 * `next-intl/server` is replaced because outside a request it throws; the
 * stand-in reads the real catalogs (`src/test/server-intl.ts`).
 */
import { describe, expect, it, vi } from "vitest";
import { Header } from "@/components/layout/Header";
import { InstallHelpView } from "@/components/pwa/InstallHelpView";
import { propsHandedTo } from "@/test/page-tree";
import { getTranslations } from "@/test/server-intl";

const { mockGetTranslations } = vi.hoisted(() => ({
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import InstallHelpPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

function paramsFor(locale: string) {
  return { params: Promise.resolve({ locale }) };
}

describe("the install help page's metadata", () => {
  it("titles and describes the page, and its preview in a chat, in English", async () => {
    expect(await generateMetadata(paramsFor("en"))).toEqual({
      title: "Install the app",
      description:
        "Add MagicAIBuilder to your home screen or computer, step by step, with Safari, Chrome or Edge.",
      openGraph: expect.objectContaining({
        title: "Install the app",
        url: "/install",
      }),
      twitter: expect.objectContaining({ title: "Install the app" }),
    });
  });

  it("titles and describes the page, and its preview in a chat, in French under /fr", async () => {
    expect(await generateMetadata(paramsFor("fr"))).toEqual({
      title: "Installer l’application",
      description:
        "Ajoutez MagicAIBuilder à votre écran d’accueil ou à votre ordinateur, étape par étape, avec Safari, Chrome ou Edge.",
      openGraph: expect.objectContaining({
        title: "Installer l’application",
        url: "/fr/install",
      }),
      twitter: expect.objectContaining({ title: "Installer l’application" }),
    });
  });
});

describe("the install help page", () => {
  it("renders the help under the app header, with no session and no deck", () => {
    const tree = InstallHelpPage();

    expect(propsHandedTo(tree, Header)).toEqual({});
    expect(propsHandedTo(tree, InstallHelpView)).toEqual({});
  });
});
