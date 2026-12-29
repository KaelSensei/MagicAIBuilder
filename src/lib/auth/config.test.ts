import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

// ─── Hoist mocks ─────────────────────────────────────────────────────────────

const { mockFindUnique, mockExecuteRaw, mockCompare, mockVerify, mockHash, mockFindEvents } = vi.hoisted(() => ({
  mockFindUnique: vi.fn(),
  mockExecuteRaw: vi.fn(),
  mockCompare: vi.fn(),
  mockVerify: vi.fn(),
  mockHash: vi.fn(),
  mockFindEvents: vi.fn(),
}));

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  return stubPrisma(await importOriginal(), {
    user: { findUnique: mockFindUnique },
    $executeRaw: mockExecuteRaw,
    securityEvent: { findMany: mockFindEvents },
    // Nobody here has two-step sign-in on.
    totpFactor: { findUnique: async () => null },
  });
});

// Only the slow comparison is replaced; `getRounds` stays real, so a test can
// read the cost of the hash that sign-in compared against.
vi.mock(import("bcryptjs"), async (importOriginal) => ({
  ...(await importOriginal()),
  compare: mockCompare,
}));
vi.mock(import("@node-rs/argon2"), async (importOriginal) => ({
  ...(await importOriginal()),
  verify: mockVerify,
  hash: mockHash,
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
  // The base of the refusal of a second step; no test here meets it.
  class CredentialsSignin extends Error {}
  // Capture the config to extract authorize fn
  return {
    CredentialsSignin,
    default: (
      config:
        | Record<string, unknown>
        | ((request: undefined) => Record<string, unknown>)
    ) => {
      // Store config for test access
      // The instance behind the routes comes last, built for each request.
      (globalThis as Record<string, unknown>).__nextAuthConfig =
        typeof config === "function" ? config(undefined) : config;
      (globalThis as Record<string, unknown>).__nextAuthConfigFor = config;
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
import { DUMMY_ARGON2_HASH, DUMMY_BCRYPT_HASH, LEGACY_BCRYPT_COST } from "./password-hash";

/** What an account from before Argon2id holds. The comparison is a mock, so it fits any password. */
const BCRYPT_HASH = `$2b$12$${"x".repeat(53)}`;
const ARGON2_HASH = DUMMY_ARGON2_HASH.replace(/[^$]+$/, "a".repeat(43));

/** The options `config.ts` handed to the Google provider when it loaded. */
const googleOptions = vi.mocked(Google).mock.calls[0]?.[0];

type AuthorizeType = (credentials: Record<string, unknown> | undefined, request: Request) => Promise<{ id: string; email: string; name: string | null; image: string | null } | null>;

function getAuthorize(): AuthorizeType {
  const config = (globalThis as Record<string, unknown>).__nextAuthConfig as Record<string, unknown>;
  const providers = config.providers as Array<{ id: string; authorize?: AuthorizeType }>;
  const credProvider = providers.find((p) => p.id === "credentials");
  if (!credProvider?.authorize) throw new Error("Credentials provider not found");
  return credProvider.authorize;
}

/** Asks Auth.js's `signIn` callback, which comes after `authorize` and before any session. */
async function admitted(user: { readonly email: string }, request?: Request): Promise<boolean> {
  const configFor = (globalThis as Record<string, unknown>).__nextAuthConfigFor as (request?: Request) => {
    readonly callbacks: { readonly signIn: (params: object) => Promise<unknown> };
  };
  const { signIn } = configFor(request).callbacks;
  return (await signIn({ user, account: { provider: "credentials" } })) === true;
}

const SIGN_IN_URL = "https://example.com/api/auth/callback/credentials";

/** A sign-in request as the hosting proxy forwards it for one client IP. */
function requestFrom(ip: string): Request {
  return new Request(SIGN_IN_URL, { method: "POST", headers: { "x-real-ip": ip } });
}

/** A sign-in request that names no client IP. */
function requestWithoutProxy(): Request {
  return new Request(SIGN_IN_URL, { method: "POST" });
}

// ─── Tests ───────────────────────────────────────────────────────────────────

describe("Google provider", () => {
  it("never links a Google sign-in to an existing account by email alone", () => {
    expect(googleOptions).toBeDefined();
    expect(googleOptions?.allowDangerousEmailAccountLinking).toBeUndefined();
  });
});

describe("Credentials authorize", () => {
  /** One attempt; without a request, it comes from no known client IP. */
  let authorize: (
    credentials: Record<string, unknown> | undefined,
    request?: Request
  ) => ReturnType<AuthorizeType>;

  beforeEach(() => {
    vi.clearAllMocks();
    const configured = getAuthorize();
    authorize = (credentials, request = requestWithoutProxy()) => configured(credentials, request);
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
    mockFindUnique.mockResolvedValueOnce({ id: "u1", email: "test@test.com", password: BCRYPT_HASH, name: "Test", image: null });
    mockCompare.mockResolvedValueOnce(false);
    const result = await authorize({ email: "test@test.com", password: "wrong" });
    expect(result).toBeNull();
  });

  it("returns user object when credentials are valid", async () => {
    mockFindUnique.mockResolvedValueOnce({ id: "u1", email: "test@test.com", password: BCRYPT_HASH, name: "Test User", image: "https://example.com/photo.jpg" });
    mockCompare.mockResolvedValueOnce(true);
    const result = await authorize({ email: "test@test.com", password: "correct" });
    expect(result).toEqual({
      id: "u1",
      email: "test@test.com",
      name: "Test User",
      image: "https://example.com/photo.jpg",
    });
  });

  // Both algorithms run each time, so an account that still has a bcrypt hash
  // takes as long as one that has moved, and as an unknown address.
  it.each([
    { stored: "a bcrypt hash", hash: BCRYPT_HASH, bcryptAgainst: BCRYPT_HASH, argon2Against: DUMMY_ARGON2_HASH },
    { stored: "an Argon2id hash", hash: ARGON2_HASH, bcryptAgainst: DUMMY_BCRYPT_HASH, argon2Against: ARGON2_HASH },
  ])("checks an account with $stored once per algorithm", async ({ hash, bcryptAgainst, argon2Against }) => {
    mockFindUnique.mockResolvedValueOnce({ id: "u1", email: "known@test.com", password: hash, name: null, image: null });
    await authorize({ email: "known@test.com", password: "typed" });
    expect(mockCompare.mock.calls).toEqual([["typed", bcryptAgainst]]);
    expect(mockVerify.mock.calls).toEqual([[argon2Against, "typed"]]);
  });

  // I-61 requirement 5.5.
  describe("an account that still has a bcrypt hash", () => {
    const account = { id: "u5", email: "old@test.com", name: "Old", image: null };

    beforeEach(() => {
      mockFindUnique.mockResolvedValueOnce({ ...account, password: BCRYPT_HASH });
      mockCompare.mockResolvedValueOnce(true);
      mockHash.mockResolvedValueOnce(ARGON2_HASH);
    });

    it("gets an Argon2id hash of the password it signed in with", async () => {
      mockExecuteRaw.mockResolvedValueOnce(1);

      expect(await authorize({ email: account.email, password: "old pass" })).toEqual(account);

      expect(mockHash).toHaveBeenCalledWith("old pass", expect.anything());
      expect(mockExecuteRaw).toHaveBeenCalledTimes(1);
      expect(mockExecuteRaw.mock.calls[0]?.slice(1)).toEqual([ARGON2_HASH, account.id, BCRYPT_HASH]);
    });

    // I-61 requirement 5.4: the session waits for that very hash to go.
    it("keeps it when its password is known from a leak, and says which has to go", async () => {
      vi.mocked(mockFindEvents).mockResolvedValueOnce([]);

      const user = await authorize({ email: account.email, password: "qwerty123456" });

      expect(user).toMatchObject({ ...account, leakedHashMark: expect.stringMatching(/^[0-9a-f]{64}$/) });
      expect(mockExecuteRaw).not.toHaveBeenCalled();
    });

    it("still signs in when the new hash cannot be stored", async () => {
      mockExecuteRaw.mockRejectedValueOnce(new Error("no database"));

      expect(await authorize({ email: account.email, password: "old pass" })).toEqual(account);
    });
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
    it("refuses after the same hash work as for an account with a password", async () => {
      mockFindUnique.mockResolvedValueOnce(account);
      mockCompare.mockResolvedValueOnce(false);

      expect(await authorize({ email, password: "secret" })).toBeNull();

      const typedPasswords = mockCompare.mock.calls.map(([typed]) => typed);
      const costs = mockCompare.mock.calls.map(([, storedHash]) => getRounds(storedHash));
      expect(typedPasswords).toEqual(["secret"]);
      expect(costs).toEqual([LEGACY_BCRYPT_COST]);
      expect(mockVerify.mock.calls).toEqual([[DUMMY_ARGON2_HASH, "secret"]]);
    });

    it("refuses even when the password happens to match the dummy hash", async () => {
      mockFindUnique.mockResolvedValueOnce(account);
      mockCompare.mockResolvedValueOnce(true);
      mockVerify.mockResolvedValueOnce(true);

      expect(await authorize({ email, password: "the dummy's own password" })).toBeNull();
    });
  });

  it("does no password check for empty input", async () => {
    expect(await authorize({ email: "", password: "secret" })).toBeNull();
    expect(await authorize({ email: "empty@test.com", password: "" })).toBeNull();
    expect(mockCompare).not.toHaveBeenCalled();
  });

  // I-61 requirement 8.3: wrong passwords in a row for one address wait longer and longer.
  describe("per address", () => {
    const FREE_FAILURES = 5;
    const FIRST_WAIT_MS = 15_000;

    async function fail(count: number, email: string, request?: Request): Promise<void> {
      for (let sent = 0; sent < count; sent += 1) {
        await authorize({ email, password: "wrong" }, request);
      }
      vi.clearAllMocks();
    }

    /** One attempt with the account's own password. */
    async function signInAs(email: string, request?: Request): Promise<boolean> {
      mockFindUnique.mockResolvedValueOnce({ id: "u4", email, password: BCRYPT_HASH, name: null, image: null });
      mockCompare.mockResolvedValueOnce(true);
      const user = await authorize({ email, password: "correct" }, request);
      mockFindUnique.mockReset();
      mockCompare.mockReset();
      return user !== null && (await admitted(user, request));
    }

    beforeEach(() => {
      vi.useFakeTimers({ toFake: ["Date"] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    it("does no lookup and no password check while an address waits, known or not", async () => {
      await fail(FREE_FAILURES, "limited@test.com");

      expect(await authorize({ email: "limited@test.com", password: "secret" })).toBeNull();
      expect(mockFindUnique).not.toHaveBeenCalled();
      expect(mockCompare).not.toHaveBeenCalled();
    });

    it("opens again after 15 seconds, and after twice as long for the next failure", async () => {
      await fail(FREE_FAILURES, "waits@test.com");
      vi.advanceTimersByTime(FIRST_WAIT_MS);
      await fail(1, "waits@test.com");

      vi.advanceTimersByTime(FIRST_WAIT_MS);
      expect(await signInAs("waits@test.com")).toBe(false);
      vi.advanceTimersByTime(FIRST_WAIT_MS);
      expect(await signInAs("waits@test.com")).toBe(true);
    });

    it("starts the count again after a sign-in", async () => {
      await fail(FREE_FAILURES - 1, "resets@test.com");
      expect(await signInAs("resets@test.com")).toBe(true);
      await fail(FREE_FAILURES - 1, "resets@test.com");

      expect(await signInAs("resets@test.com")).toBe(true);
    });

    // I-61 requirement 8.5: a stranger's failures must not slow the owner.
    it("lets the owner in from their own network while a stranger is slowed", async () => {
      const home = requestFrom("198.51.100.20");
      expect(await signInAs("owner@test.com", home)).toBe(true);
      await fail(FREE_FAILURES, "owner@test.com", requestFrom("203.0.113.20"));

      expect(await signInAs("owner@test.com", requestFrom("203.0.113.21"))).toBe(false);
      expect(await signInAs("owner@test.com", home)).toBe(true);
    });

    // The device cookie of requirement 8.5 recognises the browser on any network.
    it("lets the owner in from their own browser on a new network while a stranger is slowed", async () => {
      const device = "a".repeat(32);
      const from = (ip: string, cookie?: string) =>
        new Request(SIGN_IN_URL, {
          method: "POST",
          headers: {
            "x-real-ip": ip,
            ...(cookie ? { cookie: `mab.device=${cookie}` } : {}),
          },
        });
      expect(
        await signInAs("traveller@test.com", from("198.51.100.30", device))
      ).toBe(true);
      await fail(
        FREE_FAILURES,
        "traveller@test.com",
        requestFrom("203.0.113.30")
      );

      expect(
        await signInAs(
          "traveller@test.com",
          from("203.0.113.31", "b".repeat(32))
        )
      ).toBe(false);
      expect(
        await signInAs("traveller@test.com", from("203.0.113.32", "forged"))
      ).toBe(false);
      expect(
        await signInAs("traveller@test.com", from("203.0.113.33", device))
      ).toBe(true);
    });

    it("slows guesses from the owner's browser too", async () => {
      const from = (ip: string) =>
        new Request(SIGN_IN_URL, {
          method: "POST",
          headers: { "x-real-ip": ip, cookie: `mab.device=${"c".repeat(32)}` },
        });
      expect(await signInAs("borrowed@test.com", from("198.51.100.31"))).toBe(
        true
      );
      await fail(FREE_FAILURES, "borrowed@test.com", from("198.51.100.32"));

      expect(await signInAs("borrowed@test.com", from("198.51.100.33"))).toBe(
        false
      );
    });

    it("slows guesses from the owner's network too", async () => {
      const home = requestFrom("198.51.100.21");
      expect(await signInAs("shared-home@test.com", home)).toBe(true);
      await fail(FREE_FAILURES, "shared-home@test.com", home);

      expect(await signInAs("shared-home@test.com", home)).toBe(false);
    });
  });

  // I-61 requirement 8.2: password attempts across all addresses share one
  // limit per client IP. Each test uses its own IPs and addresses, because the
  // counters live as long as the module.
  describe("per client IP", () => {
    /** Sends `count` wrong passwords, each for a new unknown address. */
    async function spray(count: number, request: Request, label: string): Promise<void> {
      await Promise.all(
        Array.from({ length: count }, (_, i) =>
          authorize({ email: `${label}-${i}@test.com`, password: "secret" }, request)
        )
      );
    }

    it("refuses the 51st attempt without a lookup or a password check, even for a new address", async () => {
      const request = requestFrom("203.0.113.1");
      await spray(50, request, "spray");
      expect(mockCompare).toHaveBeenCalledTimes(50);
      vi.clearAllMocks();

      expect(await authorize({ email: "spray-last@test.com", password: "secret" }, request)).toBeNull();
      expect(mockFindUnique).not.toHaveBeenCalled();
      expect(mockCompare).not.toHaveBeenCalled();
    });

    it("does not count sign-ins that succeed", async () => {
      const shop = requestFrom("203.0.113.5");
      for (let player = 0; player < 60; player += 1) {
        const email = `shop-${player}@test.com`;
        mockFindUnique.mockResolvedValueOnce({ id: email, email, password: BCRYPT_HASH, name: null, image: null });
        mockCompare.mockResolvedValueOnce(true);
        expect(await authorize({ email, password: "correct" }, shop)).not.toBeNull();
      }
    });

    it("still signs a player in from another IP while one IP is refused", async () => {
      await spray(51, requestFrom("203.0.113.2"), "other-ip");
      const account = { id: "u3", email: "player@test.com", name: "Player", image: null };
      mockFindUnique.mockResolvedValueOnce({ ...account, password: BCRYPT_HASH });
      mockCompare.mockResolvedValueOnce(true);

      const signedIn = await authorize(
        { email: "player@test.com", password: "correct" },
        requestFrom("198.51.100.2")
      );
      expect(signedIn).toEqual(account);
    });

    it("does not count an attempt it refuses against the address", async () => {
      const refusedRequest = requestFrom("203.0.113.3");
      const victim = { email: "victim@test.com", password: "secret" };
      await spray(50, refusedRequest, "lockout");
      await Promise.all(Array.from({ length: 10 }, () => authorize(victim, refusedRequest)));
      vi.clearAllMocks();

      // The address still has its 5 free failures, and no more than those, even sent at once.
      const ownRequest = requestFrom("198.51.100.3");
      await Promise.all(Array.from({ length: 11 }, () => authorize(victim, ownRequest)));
      expect(mockCompare).toHaveBeenCalledTimes(5);
    });

    it("serves the IP again once 15 minutes have passed", async () => {
      vi.useFakeTimers();
      try {
        const request = requestFrom("203.0.113.4");
        await spray(50, request, "window");
        vi.clearAllMocks();

        vi.advanceTimersByTime(15 * 60_000 - 1);
        await authorize({ email: "window-early@test.com", password: "secret" }, request);
        expect(mockCompare).not.toHaveBeenCalled();

        vi.advanceTimersByTime(1);
        await authorize({ email: "window-over@test.com", password: "secret" }, request);
        expect(mockCompare).toHaveBeenCalledTimes(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it("sets no limit across addresses when the request names no client IP", async () => {
      await spray(51, requestWithoutProxy(), "no-proxy");
      expect(mockCompare).toHaveBeenCalledTimes(51);
    });
  });
});
