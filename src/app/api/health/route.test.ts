import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock Prisma ──────────────────────────────────────────────────────────────

const { mockQueryRaw } = vi.hoisted(() => ({ mockQueryRaw: vi.fn() }));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), { $queryRaw: mockQueryRaw });
});

// ─── Mock logger ──────────────────────────────────────────────────────────────

const { mockLoggerError } = vi.hoisted(() => ({ mockLoggerError: vi.fn() }));

vi.mock(import("@/lib/logger"), () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: mockLoggerError },
}));

// ─── Import after mocks ───────────────────────────────────────────────────────

import { Prisma } from "@prisma/client";
import { GET } from "./route";

/** Every column the code reads, as an up-to-date database lists them. */
const UP_TO_DATE = Prisma.dmmf.datamodel.models.flatMap((model) =>
  model.fields
    .filter((field) => field.kind !== "object")
    .map((field) => ({ table: model.name, column: field.name }))
);

/** Longer than any answer here takes, far shorter than a date. */
const A_MINUTE_MS = 60_000;

/** The database of a release whose last migration was not applied. */
const WITHOUT_DECK_MODERATION = UP_TO_DATE.filter(
  ({ table, column }) => !(table === "Deck" && column === "moderationState")
);

describe("GET /api/health", () => {
  beforeEach(() => {
    mockQueryRaw.mockReset();
    mockLoggerError.mockReset();
  });

  it("returns 200 with an ok status when the database answers", async () => {
    mockQueryRaw.mockResolvedValue(UP_TO_DATE);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({ status: "ok", db: "ok" });
    expect(body.latencyMs).toBeGreaterThanOrEqual(0);
    expect(body.latencyMs).toBeLessThan(A_MINUTE_MS);
  });

  it("returns 503 with a degraded status when the database is unreachable", async () => {
    mockQueryRaw.mockRejectedValue(new Error("connection refused"));

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ status: "degraded", db: "unreachable" });
  });

  it("returns 503 and says the database is behind when a column the code reads is missing", async () => {
    mockQueryRaw.mockResolvedValue(WITHOUT_DECK_MODERATION);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(503);
    expect(body).toMatchObject({ status: "degraded", db: "behind" });
    expect(body.latencyMs).toBeLessThan(A_MINUTE_MS);
  });

  it("names what is missing in the logs, and not in the public answer", async () => {
    mockQueryRaw.mockResolvedValue(WITHOUT_DECK_MODERATION);

    const response = await GET();

    expect(mockLoggerError).toHaveBeenCalledExactlyOnceWith(
      "The database lacks what the code reads: apply the pending migrations",
      "GET /api/health",
      { missing: ["Deck.moderationState"] }
    );
    expect(await response.text()).not.toContain("moderationState");
  });

  it("names a missing table once, not each of its columns", async () => {
    mockQueryRaw.mockResolvedValue(
      UP_TO_DATE.filter(({ table }) => table !== "Report")
    );

    await GET();

    expect(mockLoggerError).toHaveBeenCalledExactlyOnceWith(
      expect.any(String),
      "GET /api/health",
      { missing: ["Report"] }
    );
  });

  it("stays ok when the database is ahead, its migration applied before the release", async () => {
    mockQueryRaw.mockResolvedValue([
      ...UP_TO_DATE,
      { table: "Deck", column: "columnOfTheNextRelease" },
      { table: "TableOfTheNextRelease", column: "id" },
    ]);

    expect((await GET()).status).toBe(200);
    expect(mockLoggerError).not.toHaveBeenCalled();
  });

  it("does not leak the database error message to unauthenticated callers", async () => {
    mockQueryRaw.mockRejectedValue(
      new Error("password authentication failed for user 'postgres'")
    );

    const response = await GET();
    const body = await response.json();

    expect(JSON.stringify(body)).not.toContain("password");
    expect(JSON.stringify(body)).not.toContain("postgres");
  });

  it("logs the failure so a database outage leaves a trace", async () => {
    const cause = new Error("connection refused");
    mockQueryRaw.mockRejectedValue(cause);

    await GET();

    expect(mockLoggerError).toHaveBeenCalledTimes(1);
    expect(mockLoggerError.mock.calls[0]).toContain("GET /api/health");
  });

  it("reports latency even when the check fails", async () => {
    mockQueryRaw.mockRejectedValue(new Error("timeout"));

    const body = await (await GET()).json();

    expect(body.latencyMs).toBeGreaterThanOrEqual(0);
    expect(body.latencyMs).toBeLessThan(A_MINUTE_MS);
  });
});
