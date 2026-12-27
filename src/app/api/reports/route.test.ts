// @vitest-environment node
/**
 * `POST /api/reports`: the real route, guard, limit, use case and adapters
 * over in-memory tables (I-38 slice 8). Only the session and the database are
 * replaced.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reportTable } from "@/lib/community/reports/testing/report-table-fake";
import { answerPastTheLimit } from "@/test/route-budget";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  findDeck: vi.fn(),
  report: new Map<string, unknown>(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => ({
        id: where.id,
      }),
    },
    deck: { findUnique: fake.findDeck },
    report: new Proxy({}, { get: (_, call: string) => fake.report.get(call) }),
  });
});

import { POST } from "./route";

let table = reportTable();

/** The limit counts each player: one player a test. */
let reporterNumber = 0;
let reporterId = "";

const REPORT = {
  target: { type: "deck", id: "deck-1" },
  reason: "illegal_content",
  explanation: "  It sells counterfeit cards.  ",
  goodFaith: true,
};

function send(body: unknown): Promise<Response> {
  return POST(
    new Request("http://localhost/api/reports", {
      method: "POST",
      body: JSON.stringify(body),
    })
  );
}

function signInAs(id: string): void {
  fake.auth.mockResolvedValue({ user: { id } });
}

beforeEach(() => {
  vi.clearAllMocks();
  table = reportTable();
  fake.report.clear();
  for (const [call, answer] of Object.entries(table.delegate)) {
    fake.report.set(call, answer);
  }
  reporterNumber += 1;
  reporterId = `reporter-${reporterNumber}`;
  signInAs(reporterId);
  fake.findDeck.mockResolvedValue({ userId: "owner-1", isPublic: true });
});

describe("POST /api/reports", () => {
  it("stores the report and answers its reference", async () => {
    const response = await send(REPORT);

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      status: "pending",
      reference: "R-00000001",
    });
    expect(table.rows).toEqual([
      expect.objectContaining({
        reporterId,
        targetType: "deck",
        targetId: "deck-1",
        reason: "illegal_content",
        explanation: "It sells counterfeit cards.",
        goodFaith: true,
        status: "pending",
      }),
    ]);
  });

  it("corrects a report that still waits, under the same reference", async () => {
    await send(REPORT);
    const response = await send({ ...REPORT, reason: "spam" });

    expect(response.status).toBe(201);
    expect(await response.json()).toMatchObject({ reference: "R-00000001" });
    expect(table.rows).toEqual([expect.objectContaining({ reason: "spam" })]);
  });

  it.each(["dismissed", "reviewed"])(
    "answers 200 and changes nothing once the report was %s",
    async (status) => {
      table.seed({
        reporterId,
        targetType: "deck",
        targetId: "deck-1",
        reason: "spam",
        status,
        reviewedById: "moderator-1",
      });
      const before = [...table.rows];

      const response = await send(REPORT);

      expect(response.status).toBe(200);
      expect(await response.json()).toMatchObject({ status: "closed" });
      expect(table.rows).toEqual(before);
    }
  );

  it.each<[string, unknown]>([
    ["no explanation", { ...REPORT, explanation: undefined }],
    ["a blank explanation", { ...REPORT, explanation: "   " }],
    ["an explanation too long", { ...REPORT, explanation: "x".repeat(2001) }],
    ["no good-faith statement", { ...REPORT, goodFaith: undefined }],
    ["a good-faith statement refused", { ...REPORT, goodFaith: false }],
    ["an unknown reason", { ...REPORT, reason: "I dislike it" }],
    ["an unknown kind", { ...REPORT, target: { type: "user", id: "u" } }],
    ["an address for a target", { ...REPORT, target: "https://evil.test" }],
    [
      "an address beside the target",
      { ...REPORT, target: { ...REPORT.target, url: "https://evil.test" } },
    ],
  ])("refuses %s with 400 and stores nothing", async (_case, body) => {
    expect((await send(body)).status).toBe(400);
    expect(table.rows).toEqual([]);
  });

  it("requires a session", async () => {
    fake.auth.mockResolvedValue(null);

    expect((await send(REPORT)).status).toBe(401);
    expect(table.rows).toEqual([]);
  });

  it("answers a private item as a missing one", async () => {
    fake.findDeck.mockResolvedValue(null);
    const missing = await send(REPORT);
    fake.findDeck.mockResolvedValue({ userId: "owner-1", isPublic: false });
    const hidden = await send(REPORT);

    expect([missing.status, hidden.status]).toEqual([404, 404]);
    expect(await hidden.json()).toEqual(await missing.json());
    expect(table.rows).toEqual([]);
  });

  it("refuses a player's report of their own item", async () => {
    signInAs("owner-1");

    expect((await send(REPORT)).status).toBe(403);
    expect(table.rows).toEqual([]);
  });

  // I-38 requirement 5.3: a flood of reports would bury the moderators' queue.
  it("refuses a player's report past the limit before it reads the item, and nobody else's", async () => {
    signInAs("flooder-1");

    const refused = await answerPastTheLimit("reports", () => send(REPORT));

    expect(refused).toEqual({ status: 429, retryAfter: "60" });
    expect(fake.findDeck).toHaveBeenCalledTimes(10);
    signInAs("neighbour-1");
    expect((await send(REPORT)).status).toBe(201);
  });
});
