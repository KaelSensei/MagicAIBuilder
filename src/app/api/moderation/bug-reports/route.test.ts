// @vitest-environment node
/**
 * `PATCH /api/moderation/bug-reports`: who may triage a problem report, what
 * the body may hold and what is written (I-52 slice 5).
 *
 * Sociable: the real gate, schema, use case and Prisma adapter run on a stubbed
 * session and client. The rules are in `triage-bug-report.test.ts`.
 */
import { beforeEach, describe, expect, it, vi } from "vitest";

const fake = vi.hoisted(() => ({
  auth: vi.fn(),
  findUser: vi.fn(),
  findReport: vi.fn(),
  updateReports: vi.fn(),
}));

vi.mock(import("@/lib/auth/config"), () => ({ auth: fake.auth }));
vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: fake.findUser },
    bugReport: {
      findUnique: fake.findReport,
      updateMany: fake.updateReports,
    },
  });
});

import { PATCH } from "./route";

const SEEN_AT = "2026-12-27T10:00:00.000Z";
const STORED = {
  userId: "ada",
  status: "confirmed",
  answer: null,
  githubIssueNumber: null,
  triagedAt: new Date(SEEN_AT),
  closedAt: null,
};
const BODY = {
  reference: "K7QF2-9XMPT",
  status: "fixed",
  answer: "  It is done. ",
  issueNumber: 42,
  seenAt: SEEN_AT,
};

const send = (body: unknown) =>
  PATCH(
    new Request("http://localhost/api/moderation/bug-reports", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    })
  );

beforeEach(() => {
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  fake.auth.mockReset().mockResolvedValue({ user: { id: "mod" } });
  fake.findUser.mockReset().mockResolvedValue({ id: "mod", isModerator: true });
  fake.findReport.mockReset().mockResolvedValue(STORED);
  fake.updateReports.mockReset().mockResolvedValue({ count: 1 });
});

describe("PATCH /api/moderation/bug-reports", () => {
  it("writes the triage over the one the moderator read", async () => {
    const response = await send(BODY);

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect(fake.updateReports.mock.calls).toEqual([
      [
        {
          where: { id: "K7QF2-9XMPT", triagedAt: new Date(SEEN_AT) },
          data: {
            status: "fixed",
            answer: "It is done.",
            githubIssueNumber: 42,
            triagedAt: expect.any(Date),
            closedAt: expect.any(Date),
          },
        },
      ],
    ]);
  });

  it("refuses a player, and writes nothing", async () => {
    fake.findUser.mockResolvedValue({ id: "ada", isModerator: false });

    expect((await send(BODY)).status).toBe(403);
    expect(fake.updateReports).not.toHaveBeenCalled();
  });

  it("stores a blank answer as none", async () => {
    await send({ ...BODY, answer: "  " });

    expect(fake.updateReports.mock.calls[0]?.[0].data.answer).toBeNull();
  });

  const { answer: _answer, ...withoutAnswer } = BODY;
  it.each([
    ["a field it does not know", { ...BODY, internalNote: "x" }],
    ["a missing field", withoutAnswer],
    ["a state of a later slice", { ...BODY, status: "released" }],
    ["an answer over 1,000 characters", { ...BODY, answer: "a".repeat(1001) }],
    ["the issue's address", { ...BODY, issueNumber: "https://example.org" }],
    ["an issue number PostgreSQL cannot hold", { ...BODY, issueNumber: 3e9 }],
    ["an issue zero", { ...BODY, issueNumber: 0 }],
    ["another reference", { ...BODY, reference: "mine" }],
    ["a date in words", { ...BODY, seenAt: "yesterday" }],
  ])("refuses %s", async (_what, body) => {
    expect((await send(body)).status).toBe(400);
    expect(fake.findReport).not.toHaveBeenCalled();
  });

  it("refuses a body over 16 kB", async () => {
    const response = await send({ ...BODY, answer: "a".repeat(17_000) });

    expect(response.status).toBe(413);
  });

  it("answers 404 for a report that is gone", async () => {
    fake.findReport.mockResolvedValue(null);

    expect((await send(BODY)).status).toBe(404);
  });

  it("answers 409 when another change came between the read and the write", async () => {
    fake.updateReports.mockResolvedValue({ count: 0 });

    expect((await send(BODY)).status).toBe(409);
  });

  it("answers 422 to an answer nobody can read", async () => {
    fake.findReport.mockResolvedValue({ ...STORED, userId: null });

    expect((await send(BODY)).status).toBe(422);
    expect(fake.updateReports).not.toHaveBeenCalled();
  });

  it("answers 500 without details when the columns are missing", async () => {
    fake.findReport.mockRejectedValue(
      Object.assign(new Error("The column `status` does not exist"), {
        code: "P2022",
      })
    );

    const response = await send(BODY);

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({
      error: "Failed to save the triage",
    });
  });
});
