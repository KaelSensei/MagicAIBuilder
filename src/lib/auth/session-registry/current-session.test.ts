// @vitest-environment node
import { expect, it, vi } from "vitest";

const { auth } = vi.hoisted(() => ({
  auth: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { anyAccount } = await import("@/test/any-account");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: anyAccount },
  });
});

import { readCurrentSession } from "./current-session";

it("refuses a token that names no session, though its account exists", async () => {
  auth.mockResolvedValue({
    user: { id: "ada" },
    expires: "2099-01-01T00:00:00.000Z",
    registration: null,
  });

  expect(await readCurrentSession()).toEqual({ kind: "ended" });
});
