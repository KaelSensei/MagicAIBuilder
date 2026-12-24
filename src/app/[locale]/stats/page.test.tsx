/**
 * `/stats` for a reader without a session: the page sends them to sign-in, and
 * sign-in brings them back to the page in their language. The auth forms open
 * the return address as it is, so it has to carry `/fr`.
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

import StatsPage from "./page";

const open = (locale: string) =>
  StatsPage({ params: Promise.resolve({ locale }) });

beforeEach(() => {
  mockAuth.mockReset().mockResolvedValue(null);
  findAccount.mockReset().mockResolvedValue(null);
});

it.each([
  ["fr", "/fr/auth/signin?callbackUrl=%2Ffr%2Fstats"],
  ["en", "/auth/signin?callbackUrl=%2Fstats"],
])(
  "brings a signed-out %s reader back to the page in their language",
  async (locale, address) => {
    await expect(open(locale)).rejects.toThrow(`REDIRECT ${address}`);
  }
);

it("does the same for a session whose account is gone", async () => {
  mockAuth.mockResolvedValue({ user: { id: "gone" } });

  await expect(open("fr")).rejects.toThrow(
    "REDIRECT /fr/auth/signin?callbackUrl=%2Ffr%2Fstats"
  );
});
