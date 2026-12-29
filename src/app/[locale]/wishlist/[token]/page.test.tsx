/**
 * The gift page at its address (`/wishlist/[token]`, I-56 slice 3): what it tells robots and link
 * previews, and that every link that opens nothing gets the same answer.
 */
import { afterEach, expect, it, vi } from "vitest";
import { renderWithProviders } from "@/test/render";
import { getTranslations } from "@/test/server-intl";

const { findSettings, mockGetTranslations } = vi.hoisted(() => ({
  findSettings: vi.fn(),
  mockGetTranslations: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    wishlistSettings: { findUnique: findSettings },
    wantedItem: { count: async () => 0, findMany: async () => [] },
  });
});
vi.mock(import("next/headers"), async (importOriginal) => ({
  ...(await importOriginal()),
  headers: async () => new Headers({ "x-real-ip": visitor }),
}));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));
vi.mock(import("next-intl/server"), () => ({
  getTranslations: mockGetTranslations,
}));

import WishlistPage, { generateMetadata } from "./page";

mockGetTranslations.mockImplementation(getTranslations);

let visitor = "198.51.100.1";
const props = (token: string, locale = "en") => ({
  params: Promise.resolve({ locale, token }),
  searchParams: Promise.resolve({}),
});
/** What the visitor gets, as HTML. */
const html = async (token: string) => {
  const { container, unmount } = renderWithProviders(
    await WishlistPage(props(token))
  );
  const { innerHTML } = container;
  unmount();
  return innerHTML;
};

afterEach(() => {
  findSettings.mockReset();
});

it("opens for a link that is on", async () => {
  findSettings.mockResolvedValue({ userId: "ana", showPrices: true });
  const page = await html("live-token");
  expect(page).toContain("A Commander player’s wishlist");
  expect(page).not.toContain("ana");
});

it("answers the same not-found page for an unknown, turned off, replaced or malformed link", async () => {
  findSettings.mockResolvedValue(null);
  for (const token of ["never-was", "not a token!"]) {
    await expect(WishlistPage(props(token))).rejects.toThrow("NOT_FOUND");
  }
});

it("is closed to search engines, and says nothing in a link preview of whose it is or whether it exists", async () => {
  expect(await generateMetadata(props("live-token"))).toEqual({
    title: "A Commander player’s wishlist",
    description:
      "The Magic cards somebody would like to receive, with what to ask for in a shop.",
    robots: { index: false, follow: false, noarchive: true },
  });
  expect(await generateMetadata(props("never-was", "fr"))).toMatchObject({
    title: "La liste d’envies d’un joueur de Commander",
    robots: { index: false, follow: false, noarchive: true },
  });
  expect(findSettings).not.toHaveBeenCalled();
});

it("asks an address that opens page after page to wait, whatever the link", async () => {
  visitor = "198.51.100.2";
  findSettings.mockResolvedValue({ userId: "ana", showPrices: true });
  for (let visit = 0; visit < 60; visit += 1) await html("live-token");
  const refused = await html("live-token");
  expect(refused).toContain("Too many visits at once");
  expect(await html("never-was")).toBe(refused);
});
