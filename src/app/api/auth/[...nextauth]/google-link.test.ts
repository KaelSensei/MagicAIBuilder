// @vitest-environment node
/**
 * Google through the real routes (I-61 slice 10): linking it from Settings →
 * Security, what a sign-in with it records, and what it never does. The real
 * Auth.js, its adapter, the registry and `requireAuth` run; only the database,
 * Next's request functions and Google's two endpoints are stand-ins.
 */
import { NextRequest, NextResponse } from "next/server";
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import {
  fakeGoogle,
  TEST_GOOGLE_CLIENT,
  type GooglePerson,
} from "@/lib/auth/google-link/testing/fake-google";
import type {
  GoogleAccountRows,
  UserRow,
} from "@/lib/auth/google-link/testing/google-accounts-client";
import { CHALLENGE_LASTS_MS } from "@/lib/auth/passkeys/challenge";
import type { InMemoryChallengeStore } from "@/lib/auth/passkeys/testing/in-memory-challenge-store";
import { passwordHasher } from "@/lib/auth/password-hash";
import { PROOF_LASTS_MS } from "@/lib/auth/recent-proof";
import {
  aSessionAccount,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";

const ORIGIN = "http://localhost:3000";
const SESSION_COOKIE = "authjs.session-token";
const PASSWORD = "a-long-test-password";
const HOUR = 3_600_000;

interface Database extends GoogleAccountRows {
  registry: InMemorySessionStore | null;
  challenges: InMemoryChallengeStore | null;
  /** Before the migration of the passkeys, which also made the challenges' table. */
  hasNoChallenges: boolean;
  /** No transaction goes through. */
  isDown: boolean;
}

const { db, next } = vi.hoisted(() => {
  const db: Database = {
    users: new Map(),
    accounts: [],
    registry: null,
    challenges: null,
    hasNoChallenges: false,
    isDown: false,
  };
  /** What Next's `headers()` answers, and the cookies `cookies()` was given. */
  const next: {
    headers: Headers;
    readonly cookies: { name: string; value: string }[];
  } = { headers: new Headers(), cookies: [] };
  return { db, next };
});

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { sessionRegistryClient } =
    await import("@/lib/auth/session-registry/testing/session-registry-client");
  const { inMemorySessionStore } =
    await import("@/lib/auth/session-registry/testing/in-memory-session-store");
  const { inMemoryChallengeStore } =
    await import("@/lib/auth/passkeys/testing/in-memory-challenge-store");
  const { googleAccountsClient } =
    await import("@/lib/auth/google-link/testing/google-accounts-client");
  const registry = inMemorySessionStore();
  const challenges = inMemoryChallengeStore();
  db.registry = registry;
  db.challenges = challenges;
  const members = googleAccountsClient(
    db,
    challenges,
    sessionRegistryClient(registry),
    (userId) => registry.addAccount(aSessionAccount(userId))
  );
  return stubPrisma(await importOriginal(), {
    ...members,
    $queryRaw: async (statement: unknown, first: string, second: string) => {
      if (db.hasNoChallenges && String(statement).includes("AuthChallenge")) {
        throw Object.assign(new Error("Raw query failed"), {
          code: "P2010",
          meta: { code: "42P01" },
        });
      }
      return members.$queryRaw(statement, first, second);
    },
    // Nobody here has a passkey to prove themselves with.
    passkey: { findMany: async () => [] },
    $transaction: async (run: Parameters<typeof members.$transaction>[0]) => {
      if (db.isDown) throw new Error("The database is down");
      return members.$transaction(run);
    },
  });
});

vi.mock(import("next/headers"), async (importOriginal) => ({
  ...(await importOriginal()),
  headers: async () => next.headers,
  cookies: async () => {
    const { cookies } = new NextRequest(ORIGIN);
    const answered = new NextResponse().cookies;
    return Object.assign(cookies, {
      set: (name: string, value: string) => {
        next.cookies.push({ name, value });
        return answered;
      },
      delete: () => answered,
    });
  },
}));

const google = fakeGoogle();
let auth: typeof import("./route");
let link: typeof import("@/app/api/user/google/link/route");
let hash: string;
/** When the test starts: an hour after the one before, whose requests no longer count. */
let start = Date.parse("2026-12-28T10:00:00.000Z");

function registry(): InMemorySessionStore {
  if (db.registry === null) throw new Error("The database is not set up");
  return db.registry;
}

/** One browser: its cookies, and what the site answers it. */
class Browser {
  constructor(private readonly cookies = new Map<string, string>()) {}

  /** The same cookies elsewhere, as they are now. */
  copy(): Browser {
    return new Browser(new Map(this.cookies));
  }

  get sessionCookie(): string | undefined {
    return this.cookies.get(SESSION_COOKIE);
  }

  forgetSession(): void {
    this.cookies.delete(SESSION_COOKIE);
  }

  private headers(): Headers {
    return new Headers({
      cookie: [...this.cookies].map((pair) => pair.join("=")).join("; "),
      host: "localhost:3000",
      "x-forwarded-proto": "http",
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Firefox/140.0",
    });
  }

  private keep(name: string, value: string): void {
    if (value === "") this.cookies.delete(name);
    else this.cookies.set(name, value);
  }

  private async send(path: string, form?: Record<string, string>) {
    next.headers = this.headers();
    const headers = this.headers();
    if (form) headers.set("content-type", "application/x-www-form-urlencoded");
    const request = new NextRequest(new URL(path, ORIGIN), {
      method: form ? "POST" : "GET",
      headers,
      body: form && new URLSearchParams(form),
    });
    const response = await (form ? auth.POST(request) : auth.GET(request));
    for (const header of response.headers.getSetCookie()) {
      const [pair = ""] = header.split(";");
      const separator = pair.indexOf("=");
      this.keep(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return response.headers.get("location");
  }

  private async post(path: string, form: Record<string, string>) {
    next.headers = this.headers();
    const csrf = await auth.GET(
      new NextRequest(`${ORIGIN}/api/auth/csrf`, { headers: this.headers() })
    );
    for (const { name, value } of new NextResponse(null, {
      headers: csrf.headers,
    }).cookies.getAll()) {
      this.keep(name, encodeURIComponent(value));
    }
    const { csrfToken } = await csrf.json();
    return this.send(path, { ...form, csrfToken });
  }

  async signIn(userId: string): Promise<this> {
    await this.post("/api/auth/callback/credentials", {
      email: `${userId}@example.com`,
      password: PASSWORD,
    });
    expect(this.sessionCookie).toBeDefined();
    return this;
  }

  /** Presses "Link Google". */
  async askToLink(): Promise<Response> {
    next.headers = this.headers();
    next.cookies.length = 0;
    const response = await link.POST();
    for (const { name, value } of next.cookies) this.keep(name, value);
    return response;
  }

  /** @returns the address of Google's page */
  async leaveToLink(): Promise<URL> {
    const response = await this.askToLink();
    expect(response.status).toBe(200);
    const { url } = await response.json();
    expect(new URL(url).origin).toBe("https://accounts.google.com");
    return new URL(url);
  }

  /** Google sends the browser back. @returns where the site then sends it */
  comeBack(page: URL, answer: Record<string, string> = { code: "a-code" }) {
    const state = page.searchParams.get("state");
    const query = new URLSearchParams(state ? { ...answer, state } : answer);
    return this.send(`/api/auth/callback/google?${query}`);
  }

  async linkTo(person: GooglePerson): Promise<string | null> {
    google.signIn(person);
    return this.comeBack(await this.leaveToLink());
  }

  /** "Continue with Google". */
  async continueWithGoogle(person: GooglePerson): Promise<string | null> {
    google.signIn(person);
    const page = await this.post("/api/auth/signin/google", {
      callbackUrl: `${ORIGIN}/decks`,
    });
    return this.comeBack(new URL(page ?? ""));
  }
}

const ADAS_GOOGLE = {
  sub: "google-ada",
  email: "ada@example.com",
  name: "Ada",
} as const;
const WORK_GOOGLE = {
  sub: "google-work",
  email: "ada@work.example",
  name: "Ada at work",
} as const;

const backWith = (outcome: string) =>
  `${ORIGIN}/settings/security?google=${outcome}`;
const DECKS = `${ORIGIN}/decks`;

function seedUser(id: string, over: Partial<UserRow> = {}): void {
  db.users.set(id, {
    id,
    name: id,
    email: `${id}@example.com`,
    emailVerified: null,
    image: null,
    password: hash,
    ...over,
  });
  registry().addAccount(aSessionAccount(id));
}

const giveGoogle = (userId: string, providerAccountId: string) =>
  db.accounts.push({ userId, provider: "google", providerAccountId });
const ownerOf = (googleId: string) =>
  db.accounts.find((row) => row.providerAccountId === googleId)?.userId;
const logOf = (userId: string) =>
  registry()
    .events()
    .filter((event) => event.userId === userId && event.type !== "sign-in")
    .map(({ type }) => type);
/** The names of the sessions that stand. */
const standing = () =>
  registry()
    .sessions()
    .filter(({ revokedAt }) => revokedAt === null)
    .map(({ sid }) => sid);

beforeAll(async () => {
  vi.stubEnv("AUTH_SECRET", "test-secret-with-at-least-32-characters");
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", undefined);
  vi.stubEnv("AUTH_TRUST_HOST", "true");
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  vi.stubEnv("GOOGLE_CLIENT_ID", TEST_GOOGLE_CLIENT);
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-google-secret");
  vi.stubGlobal("fetch", google.fetch);
  for (const level of ["warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation(() => undefined);
  }
  auth = await import("./route");
  link = await import("@/app/api/user/google/link/route");
  hash = await passwordHasher.hash(PASSWORD);
});

beforeEach(async () => {
  start += HOUR;
  vi.useFakeTimers({ now: start, toFake: ["Date"] });
  db.accounts.length = 0;
  db.hasNoChallenges = false;
  db.isDown = false;
  for (const id of [...db.users.keys()]) registry().deleteAccount(id);
  db.users.clear();
  for (const { challenge } of db.challenges?.waiting() ?? []) {
    await db.challenges?.consume(challenge);
  }
  for (const id of ["ada", "grace"]) seedUser(id);
});

afterEach(() => void vi.useRealTimers());

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("linking Google from Settings → Security", () => {
  it("links the identity, which then opens the account", async () => {
    const browser = await new Browser().signIn("ada");
    const before = { cookie: browser.sessionCookie, sessions: standing() };

    expect(await browser.linkTo(ADAS_GOOGLE)).toBe(backWith("linked"));

    // Every column that was written: no token is one of them.
    expect(db.accounts).toEqual([
      {
        userId: "ada",
        type: "oidc",
        provider: "google",
        providerAccountId: ADAS_GOOGLE.sub,
      },
    ]);
    expect(logOf("ada")).toEqual(["google-linked", "email-verified"]);
    expect(db.users.get("ada")?.emailVerified).toEqual(new Date(start));
    // It is no sign-in: the session is the one that asked.
    expect(browser.sessionCookie).toBe(before.cookie);
    expect(standing()).toEqual(before.sessions);

    const elsewhere = new Browser();
    expect(await elsewhere.continueWithGoogle(ADAS_GOOGLE)).toBe(DECKS);
    expect(registry().sessions().at(-1)).toMatchObject({
      userId: "ada",
      method: "google",
    });
  });

  it("links a Google account with another address, and calls no address verified", async () => {
    const browser = await new Browser().signIn("ada");

    expect(await browser.linkTo(WORK_GOOGLE)).toBe(backWith("linked"));

    expect(ownerOf(WORK_GOOGLE.sub)).toBe("ada");
    expect(db.users.get("ada")).toMatchObject({
      email: "ada@example.com",
      emailVerified: null,
    });
    expect(logOf("ada")).toEqual(["google-linked"]);
  });

  it("does not take the account's address for verified when Google does not", async () => {
    const browser = await new Browser().signIn("ada");

    await browser.linkTo({ ...ADAS_GOOGLE, email_verified: false });

    expect(ownerOf(ADAS_GOOGLE.sub)).toBe("ada");
    expect(db.users.get("ada")?.emailVerified).toBeNull();
  });

  it("asks a guest to sign in, and an old session for a proof", async () => {
    expect((await new Browser().askToLink()).status).toBe(401);
    const browser = await new Browser().signIn("ada");
    vi.setSystemTime(start + PROOF_LASTS_MS);

    const response = await browser.askToLink();

    expect(response.status).toBe(403);
    expect(await response.json()).toMatchObject({
      reason: "password-required",
    });
    expect(db.challenges?.waiting()).toEqual([]);
  });

  it("refuses an identity that opens another account, and tells nothing of it", async () => {
    giveGoogle("grace", ADAS_GOOGLE.sub);
    const browser = await new Browser().signIn("ada");

    expect(await browser.linkTo(ADAS_GOOGLE)).toBe(backWith("refused"));

    expect(ownerOf(ADAS_GOOGLE.sub)).toBe("grace");
    expect(db.accounts).toHaveLength(1);
    expect([...logOf("ada"), ...logOf("grace")]).toEqual([]);
    expect(db.users.get("ada")?.emailVerified).toBeNull();
  });

  it("keeps one Google account for each account", async () => {
    giveGoogle("ada", ADAS_GOOGLE.sub);
    const browser = await new Browser().signIn("ada");

    expect(await browser.linkTo(WORK_GOOGLE)).toBe(backWith("already-linked"));

    expect(ownerOf(WORK_GOOGLE.sub)).toBeUndefined();
  });

  describe("serves the session that asked, once and for five minutes", () => {
    it.each(["ada", "grace"])(
      "links nothing when %s signs in again in that browser on the way",
      async (userId) => {
        google.signIn(WORK_GOOGLE);
        const browser = await new Browser().signIn("ada");
        const page = await browser.leaveToLink();
        await browser.signIn(userId);

        expect(await browser.comeBack(page)).toBe(backWith("expired"));

        expect(db.accounts).toEqual([]);
      }
    );

    it("links nothing, and makes no account, once the session has ended", async () => {
      google.signIn(WORK_GOOGLE);
      const browser = await new Browser().signIn("ada");
      const page = await browser.leaveToLink();
      const [sid = ""] = standing();
      await registry().store.revoke(
        { userId: "ada", sid },
        "ended-by-player",
        new Date()
      );

      expect(await browser.comeBack(page)).toBe(backWith("expired"));

      expect(db.accounts).toEqual([]);
      expect([...db.users.keys()]).toEqual(["ada", "grace"]);
    });

    it("signs nobody in when the session is gone from the browser", async () => {
      giveGoogle("ada", ADAS_GOOGLE.sub);
      google.signIn(ADAS_GOOGLE);
      const browser = await new Browser().signIn("ada");
      const page = await browser.leaveToLink();
      browser.forgetSession();

      expect(await browser.comeBack(page)).toBe(backWith("expired"));

      expect(browser.sessionCookie).toBeUndefined();
    });

    it("links nothing after five minutes", async () => {
      google.signIn(WORK_GOOGLE);
      const browser = await new Browser().signIn("ada");
      const page = await browser.leaveToLink();
      vi.setSystemTime(start + CHALLENGE_LASTS_MS);

      expect(await browser.comeBack(page)).toBe(backWith("expired"));

      expect(db.accounts).toEqual([]);
    });

    it("links nothing when the same answer is shown again", async () => {
      google.signIn(WORK_GOOGLE);
      const browser = await new Browser().signIn("ada");
      const page = await browser.leaveToLink();
      const copy = browser.copy();
      expect(await browser.comeBack(page)).toBe(backWith("linked"));
      db.accounts.length = 0;

      await copy.comeBack(page);

      expect(db.accounts).toEqual([]);
    });

    it("links nothing in a browser that did not ask, whatever it is sent", async () => {
      google.signIn(WORK_GOOGLE);
      const attacker = await new Browser().signIn("grace");
      const page = await attacker.leaveToLink();
      const victim = await new Browser().signIn("ada");

      await victim.comeBack(page);
      const other = await victim.leaveToLink();
      other.searchParams.set("state", page.searchParams.get("state") ?? "");
      await victim.comeBack(other);

      expect(db.accounts).toEqual([]);
    });
  });

  it("comes back to the page when the player says no to Google", async () => {
    const browser = await new Browser().signIn("ada");
    const page = await browser.leaveToLink();
    const refusal = { error: "access_denied" };

    expect(await browser.comeBack(page, refusal)).toBe(backWith("cancelled"));

    expect(db.challenges?.waiting()).toEqual([]);
    expect(db.accounts).toEqual([]);
  });

  it("comes back to the page when Google or the database fails", async () => {
    google.signIn(WORK_GOOGLE);
    const browser = await new Browser().signIn("ada");
    const page = await browser.leaveToLink();
    expect(await browser.comeBack(page, { error: "server_error" })).toBe(
      backWith("failed")
    );

    db.isDown = true;
    expect(await browser.linkTo(WORK_GOOGLE)).toBe(backWith("failed"));

    expect(logOf("ada")).toEqual([]);
    expect(browser.sessionCookie).toBeDefined();
  });
});

describe("a sign-in with Google", () => {
  it("keeps no token, and notes that Google verified the address", async () => {
    const person = { ...WORK_GOOGLE, email: "New.Player@example.com" };

    expect(await new Browser().continueWithGoogle(person)).toBe(DECKS);

    const made = [...db.users.values()].at(-1);
    expect(made).toMatchObject({
      email: "new.player@example.com",
      emailVerified: new Date(start),
    });
    expect(db.accounts).toEqual([
      {
        userId: made?.id,
        type: "oidc",
        provider: "google",
        providerAccountId: person.sub,
      },
    ]);
    expect(logOf(made?.id ?? "")).toEqual(["email-verified"]);
  });

  it("does not call verified an address Google has not verified", async () => {
    const person = { ...WORK_GOOGLE, email_verified: false };

    expect(await new Browser().continueWithGoogle(person)).toBe(DECKS);

    expect([...db.users.values()].at(-1)).toMatchObject({
      email: person.email,
      emailVerified: null,
    });
  });

  it("notes it for an older account at its next sign-in, and keeps the first date", async () => {
    giveGoogle("ada", ADAS_GOOGLE.sub);

    await new Browser().continueWithGoogle(ADAS_GOOGLE);
    expect(db.users.get("ada")?.emailVerified).toEqual(new Date(start));
    vi.setSystemTime(start + 60_000);
    await new Browser().continueWithGoogle(ADAS_GOOGLE);

    expect(db.users.get("ada")?.emailVerified).toEqual(new Date(start));
    expect(logOf("ada")).toEqual(["email-verified"]);
  });

  it("verifies nothing when Google's address is not the account's", async () => {
    giveGoogle("ada", WORK_GOOGLE.sub);

    expect(await new Browser().continueWithGoogle(WORK_GOOGLE)).toBe(DECKS);

    expect(db.users.get("ada")?.emailVerified).toBeNull();
  });

  // The address alone never joins an identity to an account.
  it("does not open an account that only has the same address", async () => {
    const browser = new Browser();

    expect(await browser.continueWithGoogle(ADAS_GOOGLE)).toBe(
      `${ORIGIN}/auth/signin?error=OAuthAccountNotLinked`
    );

    expect(db.accounts).toEqual([]);
    expect(browser.sessionCookie).toBeUndefined();
  });

  // Auth.js would link it to the session: a stolen one would become a way in.
  it.each([
    { who: "nobody has", owner: null },
    { who: "opens another account", owner: "grace" },
  ])(
    "links nothing to an open session when the identity is one that $who",
    async ({ owner }) => {
      if (owner !== null) giveGoogle(owner, WORK_GOOGLE.sub);
      const browser = await new Browser().signIn("ada");
      const { sessionCookie } = browser;

      expect(await browser.continueWithGoogle(WORK_GOOGLE)).toBe(
        `${ORIGIN}/auth/signin?error=OtherGoogleAccount`
      );

      expect(ownerOf(WORK_GOOGLE.sub)).toBe(owner ?? undefined);
      expect(db.users.size).toBe(2);
      expect(browser.sessionCookie).toBe(sessionCookie);
    }
  );

  it("still proves who is there to the account's own session", async () => {
    giveGoogle("ada", ADAS_GOOGLE.sub);
    const browser = await new Browser().signIn("ada");
    vi.setSystemTime(start + PROOF_LASTS_MS);

    expect(await browser.continueWithGoogle(ADAS_GOOGLE)).toBe(DECKS);

    expect((await browser.askToLink()).status).toBe(200);
  });

  it("works before the table of the challenges exists", async () => {
    db.hasNoChallenges = true;

    expect(await new Browser().continueWithGoogle(WORK_GOOGLE)).toBe(DECKS);
  });
});
