import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Mock Prisma ──────────────────────────────────────────────────────────────

const { mockUserFindUnique, mockUserCreate } = vi.hoisted(() => ({
  mockUserFindUnique: vi.fn(),
  mockUserCreate: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: {
      findUnique: mockUserFindUnique,
      create: mockUserCreate,
    },
  });
});

// ─── Import after mocks ──────────────────────────────────────────────────────

import { passwordHasher } from "@/lib/auth/password-hash";
import { POST } from "./route";

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Each request gets a unique IP so the shared in-memory rate limiter
// never trips across unrelated tests.
let ipCounter = 0;
function makeRequest(body: Record<string, unknown>, ip?: string): Request {
  ipCounter += 1;
  return new Request("http://localhost:3000/api/auth/signup", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-real-ip": ip ?? `10.0.0.${ipCounter}`,
    },
    body: JSON.stringify(body),
  });
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe("POST /api/auth/signup", () => {
  beforeEach(() => {
    mockUserFindUnique.mockReset();
    mockUserCreate.mockReset();
  });

  it("creates a new user and returns 201", async () => {
    mockUserFindUnique.mockResolvedValueOnce(null);
    mockUserCreate.mockResolvedValueOnce({
      id: "user-new",
      name: "Test User",
      email: "test@example.com",
    });

    const res = await POST(
      makeRequest({ name: "Test User", email: "test@example.com", password: "a secure password" })
    );

    expect(res.status).toBe(201);
    const body = await res.json();
    expect(body.id).toBe("user-new");
    expect(body.name).toBe("Test User");
    expect(body.email).toBe("test@example.com");
    // Should NOT return password
    expect(body).not.toHaveProperty("password");
  });

  it("lowercases the email before saving", async () => {
    mockUserFindUnique.mockResolvedValueOnce(null);
    mockUserCreate.mockResolvedValueOnce({
      id: "user-new",
      name: "Test",
      email: "test@example.com",
    });

    await POST(
      makeRequest({ name: "Test", email: "Test@Example.COM", password: "a secure password" })
    );

    expect(mockUserFindUnique).toHaveBeenCalledWith({
      where: { email: "test@example.com" },
    });
    expect(mockUserCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({ email: "test@example.com" }),
    });
  });

  // I-61 requirements 5.1 and 5.5: bcrypt read 72 bytes and ignored the rest.
  it("stores an Argon2id hash of the whole password, past 72 bytes too", async () => {
    mockUserFindUnique.mockResolvedValueOnce(null);
    mockUserCreate.mockResolvedValueOnce({ id: "u1", name: "T", email: "t@t.com" });
    const first72Bytes = "a".repeat(72);

    await POST(makeRequest({ name: "T", email: "t@t.com", password: `${first72Bytes}b` }));

    const stored: unknown = mockUserCreate.mock.calls[0]?.[0]?.data.password;
    if (typeof stored !== "string") throw new Error("no hash was stored");
    expect(stored).toMatch(/^\$argon2id\$/);
    expect(await passwordHasher.matches(`${first72Bytes}b`, stored)).toBe(true);
    expect(await passwordHasher.matches(`${first72Bytes}c`, stored)).toBe(false);
  });

  it("returns 409 when email already exists", async () => {
    mockUserFindUnique.mockResolvedValueOnce({
      id: "existing-user",
      email: "taken@example.com",
    });

    const res = await POST(
      makeRequest({ name: "New", email: "taken@example.com", password: "a secure password" })
    );

    expect(res.status).toBe(409);
    const body = await res.json();
    expect(body.error).toContain("already exists");
    expect(mockUserCreate).not.toHaveBeenCalled();
  });

  it("returns 400 for missing name", async () => {
    const res = await POST(
      makeRequest({ email: "test@example.com", password: "a secure password" })
    );

    expect(res.status).toBe(400);
    expect(mockUserFindUnique).not.toHaveBeenCalled();
  });

  it("returns 400 for missing email", async () => {
    const res = await POST(
      makeRequest({ name: "Test", password: "a secure password" })
    );

    expect(res.status).toBe(400);
  });

  it("returns 400 for missing password", async () => {
    const res = await POST(
      makeRequest({ name: "Test", email: "test@example.com" })
    );

    expect(res.status).toBe(400);
  });

  it("returns 400 for invalid email format", async () => {
    const res = await POST(
      makeRequest({ name: "Test", email: "not-an-email", password: "a secure password" })
    );

    expect(res.status).toBe(400);
  });

  // I-61 requirement 5.1. A character outside the basic plane counts once,
  // though a JavaScript string holds it as two units.
  it.each([
    ["11 characters", "a".repeat(11), 400],
    ["12 characters", "sideboarding", 201],
    ["128 characters", "a".repeat(128), 201],
    ["129 characters", "a".repeat(129), 400],
    ["11 emoji", "🂡".repeat(11), 400],
    ["128 emoji", "🂡".repeat(128), 201],
  ])("checks the length of a password of %s", async (_length, password, status) => {
    mockUserFindUnique.mockResolvedValueOnce(null);
    mockUserCreate.mockResolvedValueOnce({ id: "u1", name: "T", email: "t@t.com" });

    const res = await POST(makeRequest({ name: "T", email: "t@t.com", password }));

    expect(res.status).toBe(status);
    expect(mockUserCreate).toHaveBeenCalledTimes(status === 201 ? 1 : 0);
  });

  // I-61 requirement 5.3. Pwned Passwords does not answer here, so the list the
  // site carries decides.
  describe("a password known from a public leak", () => {
    const LEAKED = "qwerty123456";

    it("is refused with a status of its own, and no account is made", async () => {
      const res = await POST(makeRequest({ name: "T", email: "t@t.com", password: LEAKED }));

      expect(res.status).toBe(422);
      expect(await res.json()).toMatchObject({ reason: "leaked-password" });
      expect(mockUserCreate).not.toHaveBeenCalled();
    });

    it("is refused alike whether or not the address has an account", async () => {
      mockUserFindUnique.mockResolvedValue({ id: "existing-user", email: "taken@example.com" });
      const taken = await POST(makeRequest({ name: "T", email: "taken@example.com", password: LEAKED }));
      mockUserFindUnique.mockResolvedValue(null);
      const free = await POST(makeRequest({ name: "T", email: "free@example.com", password: LEAKED }));

      expect([taken.status, await taken.text()]).toEqual([free.status, await free.text()]);
      // Nor by the time taken: the account is not looked up.
      expect(mockUserFindUnique).not.toHaveBeenCalled();
    });

    it("leaves neither the password nor the address in the log", async () => {
      const lines: string[] = [];
      const keep = (...parts: readonly unknown[]) => void lines.push(JSON.stringify(parts));
      const spies = (["log", "info", "warn", "error"] as const).map((level) =>
        vi.spyOn(console, level).mockImplementation(keep)
      );

      await POST(makeRequest({ name: "T", email: "quiet@example.com", password: LEAKED }));
      for (const spy of spies) spy.mockRestore();

      const log = lines.join("\n");
      expect(log).toContain("Leaked passwords could not be asked");
      expect(log).not.toContain(LEAKED);
      expect(log).not.toContain("quiet@example.com");
      expect(log).not.toContain("/range/");
    });
  });

  it("returns 400 for name exceeding 100 characters", async () => {
    const res = await POST(
      makeRequest({
        name: "a".repeat(101),
        email: "test@example.com",
        password: "a secure password",
      })
    );

    expect(res.status).toBe(400);
  });

  it("returns 500 when Prisma throws an unexpected error", async () => {
    mockUserFindUnique.mockRejectedValueOnce(new Error("DB connection lost"));

    const res = await POST(
      makeRequest({ name: "Test", email: "test@example.com", password: "a secure password" })
    );

    expect(res.status).toBe(500);
  });

  it("returns 429 after too many attempts from the same IP", async () => {
    mockUserFindUnique.mockResolvedValue(null);
    mockUserCreate.mockResolvedValue({
      id: "user-rl",
      name: "Test",
      email: "rl@example.com",
    });

    const body = { name: "Test", email: "rl@example.com", password: "a secure password" };
    let last: Response = new Response(null);
    for (let i = 0; i < 6; i += 1) {
      last = await POST(makeRequest(body, "10.99.99.99"));
    }

    expect(last.status).toBe(429);
    expect(last.headers.get("Retry-After")).not.toBeNull();
  });
});
