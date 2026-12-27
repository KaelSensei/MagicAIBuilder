/**
 * Who the change of password after a leak is for: a session that waits for it,
 * one that no longer does, and nobody else (I-61 requirement 5.4).
 */
import { isValidElement } from "react";
import { beforeEach, expect, it, vi } from "vitest";
import type { CurrentSession } from "@/lib/auth/session-registry/current-session";
import { aSessionAccount } from "@/lib/auth/session-registry/testing/in-memory-session-store";

const { readCurrentSession } = vi.hoisted(() => ({
  readCurrentSession: vi.fn<() => Promise<CurrentSession>>(),
}));

// eslint-disable-next-line no-restricted-syntax -- the session's own states are pinned by session-registry.test.ts; here each is only handed to the page
vi.mock(
  import("@/lib/auth/session-registry/current-session"),
  async (importOriginal) => ({
    ...(await importOriginal()),
    readCurrentSession,
  })
);
vi.mock(import("@/lib/auth/config"), () => ({ auth: vi.fn() }));
vi.mock(import("next-intl/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  getLocale: async () => "fr" as const,
}));
vi.mock(import("next/navigation"), async (importOriginal) => ({
  ...(await importOriginal()),
  // As Next.js does, the redirect ends the render by throwing.
  redirect: (url: string) => {
    throw new Error(`REDIRECT ${url}`);
  },
}));

import ChangePasswordPage from "./page";

const live = {
  user: aSessionAccount("ada"),
  sid: "here",
  provenAt: undefined,
} as const;

/** @returns what the page gives its view */
async function open(callbackUrl?: string | readonly string[]) {
  const page = await ChangePasswordPage({
    searchParams: Promise.resolve({ callbackUrl }),
  });
  if (!isValidElement(page)) throw new Error("The page shows nothing");
  return page.props;
}

beforeEach(() => {
  readCurrentSession.mockReset();
});

it("asks for the change, then leads back to the page asked for", async () => {
  readCurrentSession.mockResolvedValue({
    kind: "password-change-due",
    ...live,
  });

  expect(await open("/fr/collection?view=list")).toEqual({
    email: "ada@test.com",
    isDue: true,
    callbackUrl: "/fr/collection?view=list",
  });
});

it.each([[undefined], ["https://evil.example"], [["/a", "/b"]]])(
  "leads to the deck list from %j",
  async (callbackUrl) => {
    readCurrentSession.mockResolvedValue({ kind: "signed-in", ...live });

    expect(await open(callbackUrl)).toMatchObject({
      isDue: false,
      callbackUrl: "/decks",
    });
  }
);

it.each([{ kind: "guest" }, { kind: "ended" }] as const)(
  "sends a browser without a session to sign in ($kind)",
  async (session) => {
    readCurrentSession.mockResolvedValue(session);

    await expect(open()).rejects.toThrow("REDIRECT /fr/auth/signin");
  }
);

it("fails, and sends nobody away, when the database does not answer", async () => {
  readCurrentSession.mockResolvedValue({
    kind: "unknown",
    cause: new Error("no answer"),
  });

  await expect(open()).rejects.toThrow("no answer");
});
