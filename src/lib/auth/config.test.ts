import { describe, it, expect, vi, beforeEach } from "vitest";

// ─── Hoist mocks ─────────────────────────────────────────────────────────────

const { mockFindUnique, mockCompare } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
  mockCompare: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: mockFindUnique },
  });
});

// Only the slow comparison is replaced; `getRounds` stays real, so a test can
// read the cost of the hash that sign-in compared against.
vi.mock(import("bcryptjs"), async (importOriginal) => ({
  ...(await importOriginal()),
  compare: mockCompare,
}));

vi.mock("@/lib/auth/edge-config", () => ({
  edgeAuthConfig: {
    session: { strategy: "jwt" },
    pages: { signIn: "/auth/signin", error: "/auth/signin" },
    providers: [],
    callbacks: {
      jwt: vi.fn(({ token }: { token: Record<string, unknown> }) => token),
      session: vi.fn(({ session }: { session: unknown }) => session),
      authorized: vi.fn(() => true),
    },
  },
}));

vi.mock("next-auth", () => {
  // Capture the config to extract authorize fn
  return {
    default: (config: Record<string, unknown>) => {
      // Store config for test access
      (globalThis as Record<string, unknown>).__nextAuthConfig = config;
      return {
        handlers: {},
        auth: vi.fn(),
        signIn: vi.fn(),
        signOut: vi.fn(),
      };
    },
  };
});

vi.mock("next-auth/providers/google", () => ({
  default: vi.fn(() => ({ id: "google", name: "Google", type: "oidc" })),
}));

vi.mock("next-auth/providers/credentials", () => ({
  default: vi.fn((opts: Record<string, unknown>) => ({
    id: "credentials",
    name: "credentials",
    type: "credentials",
    authorize: opts.authorize,
  })),
}));

vi.mock(import("@auth/prisma-adapter"), () => ({
  PrismaAdapter: vi.fn(() => ({})),
}));

// Set env vars
vi.stubEnv("GOOGLE_CLIENT_ID", "test-id");
vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-secret");

// ─── Import triggers NextAuth() ──────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-unused-vars -- side-effect import triggers NextAuth config
import "./config";
import { getRounds } from "bcryptjs";
import Google from "next-auth/providers/google";
import { PASSWORD_HASH_COST } from "./password-hash";

/** The options `config.ts` handed to the Google provider when it loaded. */
const googleOptions = vi.mocked(Google).mock.calls[0]?.[0];

type AuthorizeType = (credentials: Record<string, unknown> | undefined) => Promise<{ id: string; email: string; name: string | null; image: string | null } | null>;

function getAuthorize(): AuthorizeType {
  const config = (globalThis as Record<string, unknown>).__nextAuthConfig as Record<string, unknown>;
  const providers = config.providers as Array<{ id: string; authorize?: AuthorizeType }>;
  const credProvider = providers.find((p) => p.id === "credentials");
  if (!credProvider?.authorize) throw new Error("Credentials provider not found");
  return credProvider.authorize;
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("Google provider", () => {
  it("never links a Google sign-in to an existing account by email alone", () => {
    expect(googleOptions).toBeDefined();
    expect(googleOptions?.allowDangerousEmailAccountLinking).toBeUndefined();
  });
});

describe("Credentials authorize", () => {
  let authorize: AuthorizeType;

  beforeEach(() => {
    vi.clearAllMocks();
    authorize = getAuthorize();
  });

  it("returns null when email is missing", async () => {
    const result = await authorize({ password: "secret" });
    expect(result).toBeNull();
  });

  it("returns null when password is missing", async () => {
    const result = await authorize({ email: "test@test.com" });
    expect(result).toBeNull();
  });

  it("returns null when credentials are undefined", async () => {
    const result = await authorize(undefined);
    expect(result).toBeNull();
  });

  it("refuses an email or a password that is not text, without looking up an account", async () => {
    expect(await authorize({ email: ["test@test.com"], password: "secret" })).toBeNull();
    expect(await authorize({ email: "test@test.com", password: { length: 6 } })).toBeNull();
    expect(mockFindUnique).not.toHaveBeenCalled();
  });

  it("returns null when user is not found in DB", async () => {
    mockFindUnique.mockResolvedValueOnce(null);
    const result = await authorize({ email: "test@test.com", password: "secret" });
    expect(result).toBeNull();
    expect(mockFindUnique).toHaveBeenCalledWith({ where: { email: "test@test.com" } });
  });

  it("returns null when user has no password (OAuth-only)", async () => {
    mockFindUnique.mockResolvedValueOnce({ id: "u1", email: "test@test.com", password: null });
    const result = await authorize({ email: "test@test.com", password: "secret" });
    expect(result).toBeNull();
  });

  it("returns null when password does not match", async () => {
    mockFindUnique.mockResolvedValueOnce({ id: "u1", email: "test@test.com", password: "hashed", name: "Test", image: null });
    mockCompare.mockResolvedValueOnce(false);
    const result = await authorize({ email: "test@test.com", password: "wrong" });
    expect(result).toBeNull();
  });

  it("returns user object when credentials are valid", async () => {
    mockFindUnique.mockResolvedValueOnce({ id: "u1", email: "test@test.com", password: "hashed", name: "Test User", image: "https://example.com/photo.jpg" });
    mockCompare.mockResolvedValueOnce(true);
    const result = await authorize({ email: "test@test.com", password: "correct" });
    expect(result).toEqual({
      id: "u1",
      email: "test@test.com",
      name: "Test User",
      image: "https://example.com/photo.jpg",
    });
  });

  it("checks a known address once, against its own stored password", async () => {
    mockFindUnique.mockResolvedValueOnce({ id: "u1", email: "known@test.com", password: "hashed", name: null, image: null });
    mockCompare.mockResolvedValueOnce(true);
    await authorize({ email: "known@test.com", password: "correct" });
    expect(mockCompare.mock.calls).toEqual([["correct", "hashed"]]);
  });

  // I-61 requirement 8.6: the response time must not tell which addresses have
  // a password, so an address without one costs the same comparison.
  describe.each([
    { who: "an unknown address", email: "unknown@test.com", account: null },
    {
      who: "an account that only uses Google",
      email: "google-only@test.com",
      account: { id: "u2", email: "google-only@test.com", password: null, name: "G", image: null },
    },
  ])("for $who", ({ email, account }) => {
    it("refuses after one password check at the cost sign-up uses", async () => {
      mockFindUnique.mockResolvedValueOnce(account);
      mockCompare.mockResolvedValueOnce(false);

      expect(await authorize({ email, password: "secret" })).toBeNull();

      const typedPasswords = mockCompare.mock.calls.map(([typed]) => typed);
      const costs = mockCompare.mock.calls.map(([, storedHash]) => getRounds(storedHash));
      expect(typedPasswords).toEqual(["secret"]);
      expect(costs).toEqual([PASSWORD_HASH_COST]);
    });

    it("refuses even when the password happens to match the dummy hash", async () => {
      mockFindUnique.mockResolvedValueOnce(account);
      mockCompare.mockResolvedValueOnce(true);

      expect(await authorize({ email, password: "the dummy's own password" })).toBeNull();
    });
  });

  it("does no password check for empty input", async () => {
    expect(await authorize({ email: "", password: "secret" })).toBeNull();
    expect(await authorize({ email: "empty@test.com", password: "" })).toBeNull();
    expect(mockCompare).not.toHaveBeenCalled();
  });

  it("does no password check once the address is rate-limited", async () => {
    const attempt = { email: "limited@test.com", password: "secret" };
    // 10 attempts per address fill the 15-minute window.
    await Promise.all(Array.from({ length: 10 }, () => authorize(attempt)));
    vi.clearAllMocks();

    expect(await authorize(attempt)).toBeNull();
    expect(mockFindUnique).not.toHaveBeenCalled();
    expect(mockCompare).not.toHaveBeenCalled();
  });
});
