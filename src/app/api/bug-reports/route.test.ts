// @vitest-environment node
/**
 * `POST /api/bug-reports`: who may send a problem report, what the body may
 * hold and how each refusal reads (I-52 slice 3).
 *
 * Sociable: the real guard, schema, use case and Prisma adapter run on a
 * stubbed session and a stubbed client. Each test sends from an address of
 * its own, because the limiter outlives a test.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { aBugReport } from "@/lib/bug-report/testing/a-bug-report";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  createReport: vi.fn(),
  findDeck: vi.fn(),
  findUser: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    bugReport: { create: fake.createReport },
    deck: { findUnique: fake.findDeck },
    user: { findUnique: fake.findUser },
  });
});

import { POST } from "./route";

let client = 0;

/** Sends a body as one visitor; by default one no other test shares. */
function send(body: unknown, address = `203.0.113.${client}`) {
  return POST(
    new Request("http://localhost/api/bug-reports", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-real-ip": address,
        "user-agent": "Mozilla/5.0 (secret signature)",
      },
      body: typeof body === "string" ? body : JSON.stringify(body),
    })
  );
}

function signIn(id: string): void {
  fake.auth.mockResolvedValue({ user: { id } });
  fake.findUser.mockResolvedValue({ id });
}

beforeEach(() => {
  client += 1;
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  fake.auth.mockReset().mockResolvedValue(null);
  fake.findUser.mockReset().mockResolvedValue(null);
  fake.findDeck.mockReset().mockResolvedValue(null);
  fake.createReport.mockReset().mockResolvedValue({ id: "stored" });
});

describe("POST /api/bug-reports", () => {
  it("stores a signed-out player's report and answers its reference", async () => {
    const response = await send(aBugReport());

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({ reference: "K7QF2-9XMPT" });
  });

  it("writes the listed columns and nothing of the request's headers", async () => {
    signIn("ada");

    await send(aBugReport({}, { signedIn: true }));

    expect(fake.createReport.mock.calls[0]?.[0].data).toEqual({
      id: "K7QF2-9XMPT",
      userId: "ada",
      kind: "bug",
      description: "The mana curve is empty.",
      expected: null,
      deckId: null,
      page: "/share/[token]",
      locale: "en",
      build: "3041ae6",
      browser: "firefox",
      browserMajor: 146,
      os: "linux",
      viewport: "large",
      errorDigest: null,
      errorEventId: null,
    });
  });

  it("takes a report from a session whose account is gone as an anonymous one", async () => {
    fake.auth.mockResolvedValue({ user: { id: "deleted" } });

    const response = await send(aBugReport({}, { signedIn: true }));

    expect(response.status).toBe(201);
    expect(fake.createReport.mock.calls[0]?.[0].data.userId).toBeNull();
  });

  const { context, ...told } = aBugReport();
  it.each([
    ["an extra field", { ...told, context, email: "ana@example.org" }],
    [
      "an extra fact",
      { ...told, context: { ...context, userAgent: "Mozilla/5.0" } },
    ],
    [
      "an address in place of a page",
      { ...told, context: { ...context, page: "/share/abc123" } },
    ],
    ["no description", { ...told, context, description: "   " }],
    [
      "a description over 2,000 characters",
      { ...told, context, description: "a".repeat(2001) },
    ],
    ["an unknown kind", { ...told, context, kind: "praise" }],
    ["a reference of its own making", { ...told, context, reference: "mine" }],
    ["no object at all", "null"],
  ])("refuses %s and stores nothing", async (_what, body) => {
    const response = await send(body);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Invalid problem report" });
    expect(fake.createReport).not.toHaveBeenCalled();
  });

  it("refuses a body over 32 kB before reading it all", async () => {
    const response = await send(
      aBugReport({ description: "a".repeat(40_000) })
    );

    expect(response.status).toBe(413);
  });

  it("refuses a deck its sender may not name, whether it is private or missing", async () => {
    fake.findDeck.mockResolvedValue({
      userId: "ada",
      isPublic: false,
      shareEnabled: true,
    });

    const response = await send(aBugReport({ deckId: "deck-1" }));

    expect(response.status).toBe(422);
    expect(await response.json()).toEqual({
      error: "Deck not available",
      code: "deck_unavailable",
    });
  });

  it("answers a repeated report with 200 and the same reference", async () => {
    fake.createReport.mockRejectedValue(
      Object.assign(new Error("Unique constraint"), { code: "P2002" })
    );

    const response = await send(aBugReport());

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ reference: "K7QF2-9XMPT" });
  });

  it("answers 500 without details when the table is missing", async () => {
    fake.createReport.mockRejectedValue(
      Object.assign(new Error("The table `BugReport` does not exist"), {
        code: "P2021",
      })
    );

    const response = await send(aBugReport());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to store the problem report",
    });
  });

  it("lets one address send five reports in fifteen minutes", async () => {
    const statuses: number[] = [];
    for (let sent = 0; sent < 6; sent += 1) {
      statuses.push((await send(aBugReport())).status);
    }

    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
  });

  it("lets one account send five reports, from any number of addresses", async () => {
    signIn("prolific");

    const statuses: number[] = [];
    for (let sent = 0; sent < 6; sent += 1) {
      const response = await send(aBugReport(), `198.51.100.${sent}`);
      statuses.push(response.status);
    }

    expect(statuses).toEqual([201, 201, 201, 201, 201, 429]);
  });
});
