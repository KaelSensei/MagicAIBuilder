import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkRateLimit, getClientIp } from ".";
import { RATE_LIMITS } from "./limits";

const { queries } = vi.hoisted(() => ({ queries: vi.fn() }));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    $queryRaw: queries,
    $executeRaw: queries,
  });
});

describe("checkRateLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubEnv("AUTH_SECRET", "a server secret");
    vi.spyOn(console, "warn").mockImplementation(() => undefined);
    queries.mockReset();
  });
  afterEach(() => {
    // Past the pause a failing test leaves behind.
    vi.advanceTimersByTime(60_000);
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("counts a shared limit in the database, and never sends it an address in clear", async () => {
    queries.mockResolvedValueOnce([{ count: 1 }]);

    expect(await checkRateLimit("signup", "203.0.113.7")).toEqual({
      allowed: true,
    });

    expect(queries).toHaveBeenCalled();
    const sent = JSON.stringify(queries.mock.calls);
    expect(sent).toContain("signup:");
    expect(sent).not.toContain("203.0.113.7");
  });

  it("answers what the database refused", async () => {
    queries.mockResolvedValueOnce([]).mockResolvedValueOnce([{ waitMs: 1500 }]);

    expect(await checkRateLimit("signup", "203.0.113.8")).toEqual({
      allowed: false,
      retryAfterMs: 1500,
    });
  });

  it("asks the database nothing for a limit of the instance", async () => {
    const { requests } = RATE_LIMITS["deck-read"];
    for (let sent = 0; sent < requests; sent += 1) {
      await checkRateLimit("deck-read", "203.0.113.9");
    }

    expect((await checkRateLimit("deck-read", "203.0.113.9")).allowed).toBe(
      false
    );
    expect(queries).not.toHaveBeenCalled();
  });

  it("limits in memory when the database fails, and logs one line without the address", async () => {
    const line = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    queries.mockRejectedValue(new Error("no table, for 203.0.113.10"));
    const decisions = [];
    for (let sent = 0; sent <= RATE_LIMITS.signup.requests; sent += 1) {
      decisions.push((await checkRateLimit("signup", "203.0.113.10")).allowed);
    }

    expect(decisions).toEqual([true, true, true, true, true, false]);
    expect(line).toHaveBeenCalledTimes(1);
    expect(JSON.stringify(line.mock.calls)).not.toContain("203.0.113.10");
  });
});

describe("getClientIp", () => {
  it("prefers first x-forwarded-for entry", () => {
    const req = new Request("https://example.com", {
      headers: { "x-forwarded-for": "  203.0.113.1, 10.0.0.1 " },
    });
    expect(getClientIp(req)).toBe("203.0.113.1");
  });

  it("falls back to x-real-ip", () => {
    const req = new Request("https://example.com", {
      headers: { "x-real-ip": "198.51.100.2" },
    });
    expect(getClientIp(req)).toBe("198.51.100.2");
  });

  it("returns unknown when no proxy headers", () => {
    expect(getClientIp(new Request("https://example.com"))).toBe("unknown");
  });

  it.each([
    ["2001:db8:1:2:aaaa::1", "2001:db8:1:2::/64"],
    ["2001:0DB8:0001:0002:ffff:0:0:9", "2001:db8:1:2::/64"],
    ["2001:db8::1", "2001:db8:0:0::/64"],
    ["::1", "0:0:0:0::/64"],
  ])("names the network of an IPv6 client: %s", (address, network) => {
    const request = new Request("https://example.com", {
      headers: { "x-real-ip": address },
    });
    expect(getClientIp(request)).toBe(network);
  });

  it("reads an IPv4 address written as IPv6", () => {
    const request = new Request("https://example.com", {
      headers: { "x-real-ip": "::ffff:203.0.113.4" },
    });
    expect(getClientIp(request)).toBe("203.0.113.4");
  });
});
