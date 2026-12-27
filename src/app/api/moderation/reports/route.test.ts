// @vitest-environment node
/**
 * `/api/moderation/reports`: the queue of every kind of reported item and its
 * decisions, over in-memory tables (I-38 slice 8). The moderator gate is the
 * real one; only the session and the database are replaced.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { reportTable } from "@/lib/community/reports/testing/report-table-fake";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  isModerator: true,
  report: new Map<string, unknown>(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const none = { findMany: async () => [] };
  return stubPrisma(await importOriginal(), {
    user: {
      findUnique: async ({ where }: { where: { id: string } }) => ({
        id: where.id,
        isModerator: fake.isModerator,
      }),
      findMany: async () => [
        {
          id: "ana",
          username: "ana",
          name: "Ana",
          moderationState: "visible",
        },
      ],
    },
    deck: { findMany: async () => [] },
    deckComment: none,
    deckRating: none,
    cardPackage: none,
    report: new Proxy({}, { get: (_, call: string) => fake.report.get(call) }),
  });
});

import { GET, PATCH } from "./route";

let table = reportTable();

function seed(reporterId: string, targetType: string, targetId: string): void {
  table.seed({ reporterId, targetType, targetId, reason: "spam" });
}

function decide(body: unknown): Promise<Response> {
  return PATCH(
    new Request("http://localhost/api/moderation/reports", {
      method: "PATCH",
      body: JSON.stringify(body),
    })
  );
}

beforeEach(() => {
  table = reportTable();
  fake.report.clear();
  for (const [call, answer] of Object.entries(table.delegate)) {
    fake.report.set(call, answer);
  }
  fake.isModerator = true;
  fake.auth.mockResolvedValue({ user: { id: "moderator-1" } });
  seed("ben", "deck", "deck-gone");
  seed("ben", "profile", "ana");
  seed("cleo", "deck", "deck-gone");
});

describe("GET /api/moderation/reports", () => {
  it("lists every kind of item once, the longest waiting first, with its duplicates", async () => {
    const response = await GET();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      cases: [
        {
          target: { type: "deck", id: "deck-gone" },
          item: null,
          isOwn: false,
          reportCount: 2,
          reports: [
            expect.objectContaining({ reporter: "name-of-ben" }),
            expect.objectContaining({ reporter: "name-of-cleo" }),
          ],
        },
        expect.objectContaining({
          target: { type: "profile", id: "ana" },
          item: {
            name: "Ana",
            text: null,
            author: "ana",
            authorLabel: "Ana (@ana)",
            path: "/u/ana",
            isPublic: true,
            isHidden: false,
          },
          reportCount: 1,
        }),
      ],
    });
  });

  it("refuses a player who is not a moderator", async () => {
    fake.isModerator = false;

    expect((await GET()).status).toBe(403);
  });
});

describe("PATCH /api/moderation/reports", () => {
  const READ = ["cmreport00000001", "cmreport00000003"];

  it("closes every report of the case at once, in the moderator's name", async () => {
    const response = await decide({ reportIds: READ, status: "reviewed" });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ closed: 2 });
    expect(
      table.rows.map(({ status, reviewedById }) => [status, reviewedById])
    ).toEqual([
      ["reviewed", "moderator-1"],
      ["pending", null],
      ["reviewed", "moderator-1"],
    ]);
  });

  it("refuses with 403 a report about the moderator's own profile", async () => {
    fake.auth.mockResolvedValue({ user: { id: "ana" } });

    const response = await decide({
      reportIds: ["cmreport00000002"],
      status: "dismissed",
    });

    expect(response.status).toBe(403);
    expect(table.rows[1]?.status).toBe("pending");
  });

  it("answers 404 when another moderator closed them first", async () => {
    await decide({ reportIds: READ, status: "reviewed" });

    expect(
      (await decide({ reportIds: READ, status: "dismissed" })).status
    ).toBe(404);
    expect(table.rows[0]?.status).toBe("reviewed");
  });

  it.each<[string, unknown]>([
    ["an unknown decision", { reportIds: READ, status: "deleted" }],
    ["no report", { reportIds: [], status: "reviewed" }],
    ["no list", { status: "reviewed" }],
  ])("refuses %s with 400", async (_case, body) => {
    expect((await decide(body)).status).toBe(400);
    expect(table.rows.every(({ status }) => status === "pending")).toBe(true);
  });

  it("refuses a player who is not a moderator, and closes nothing", async () => {
    fake.isModerator = false;

    expect((await decide({ reportIds: READ, status: "reviewed" })).status).toBe(
      403
    );
    expect(table.rows.every(({ status }) => status === "pending")).toBe(true);
  });
});
