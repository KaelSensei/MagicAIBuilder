/**
 * `/profile`, where the account menu's "Profile" leads: it sends the player on
 * to their public page, or to the settings that let them choose the username
 * that page needs. It never renders and never answers 404.
 */
import { beforeEach, expect, it, vi } from "vitest";

const { mockAuth, findAccount } = vi.hoisted(() => ({
  mockAuth: vi.fn(),
  findAccount: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: mockAuth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: findAccount },
  });
});
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  // As Next.js does, the redirect ends the render by throwing.
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

import ProfilePage from "./page";

const open = (locale: string) =>
  ProfilePage({ params: Promise.resolve({ locale }) });

beforeEach(() => {
  mockAuth.mockReset().mockResolvedValue({ user: { id: "player-1" } });
  findAccount.mockReset();
});

it.each([
  ["en", "/u/kael"],
  ["fr", "/fr/u/kael"],
])(
  "opens the public profile of a %s player who has a username",
  async (locale, address) => {
    findAccount.mockResolvedValue({ id: "player-1", username: "kael" });

    await expect(open(locale)).rejects.toThrow(`REDIRECT ${address}`);
  }
);

it("leads a player without a username to the place where they choose one", async () => {
  findAccount.mockResolvedValue({ id: "player-1", username: null });

  await expect(open("fr")).rejects.toThrow(
    "REDIRECT /fr/settings/account#username"
  );
});

it("asks a signed-out visitor to sign in, then brings them back", async () => {
  mockAuth.mockResolvedValue(null);

  await expect(open("fr")).rejects.toThrow(
    "REDIRECT /fr/auth/signin?callbackUrl=%2Ffr%2Fprofile"
  );
});

it("does the same for a session whose account is gone", async () => {
  findAccount.mockResolvedValue(null);

  await expect(open("en")).rejects.toThrow(
    "REDIRECT /auth/signin?callbackUrl=%2Fprofile"
  );
});
