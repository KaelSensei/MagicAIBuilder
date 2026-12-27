// @vitest-environment node
/**
 * The life of a session, through the real Auth.js route, the real middleware
 * callbacks and the real `requireAuth` (I-61 slice 2). Each test drives one or
 * more browsers; only the database and Next's `headers()` are stand-ins.
 */
import { NextRequest } from "next/server";
import { decode, encode, type JWT } from "next-auth/jwt";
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
import { passwordHasher } from "@/lib/auth/password-hash";
import type { SessionAccount } from "@/lib/auth/session-registry/session-store";
import {
  aSessionAccount,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";

const ORIGIN = "http://localhost:3000";
const SECRET = "test-secret-with-at-least-32-characters";
const SESSION_COOKIE = "authjs.session-token";
const PASSWORD = "a-long-test-password";
/** In the list the site carries, which decides while Pwned Passwords is silent. */
const LEAKED = "qwerty123456";
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.parse("2026-12-27T10:00:00.000Z");
const FIREFOX =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0";

interface Database {
  registry: InMemorySessionStore | null;
  readonly outage: { isDown: boolean };
  readonly users: Map<string, SessionAccount & { readonly password: string }>;
}

const { db, requestHeaders } = vi.hoisted(() => {
  const db: Database = {
    registry: null,
    outage: { isDown: false },
    users: new Map(),
  };
  return { db, requestHeaders: { current: new Headers() } };
});

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { sessionRegistryClient } =
    await import("@/lib/auth/session-registry/testing/session-registry-client");
  const { inMemorySessionStore: newStore } =
    await import("@/lib/auth/session-registry/testing/in-memory-session-store");
  db.registry = newStore();
  return stubPrisma(await importOriginal(), {
    ...sessionRegistryClient(db.registry, db.outage),
    user: {
      findUnique: async ({
        where,
      }: {
        readonly where: { readonly id?: string; readonly email?: string };
      }) => {
        if (db.outage.isDown) throw new Error("The database is down");
        return (
          [...db.users.values()].find(
            ({ id, email }) => id === where.id || email === where.email
          ) ?? null
        );
      },
    },
  });
});

vi.mock(import("next/headers"), async (importOriginal) => ({
  ...(await importOriginal()),
  headers: async () => requestHeaders.current,
}));

let route: typeof import("./route");
let reauth: typeof import("@/app/api/user/reauth/route");
let requireAuth: typeof import("@/lib/auth/helpers").requireAuth;
let requireAuthToChangePassword: typeof import("@/lib/auth/helpers").requireAuthToChangePassword;
let readViewerId: typeof import("@/lib/auth/session-registry/current-session").readViewerId;
let edgeAuthConfig: typeof import("@/lib/auth/edge-config").edgeAuthConfig;

function registry(): InMemorySessionStore {
  if (db.registry === null) throw new Error("The database is not set up");
  return db.registry;
}

/**
 * The request as Next.js gives it to a route: a proxy around it
 * (`proxyNextRequest` in next/dist/server/route-modules/app-route/module.js).
 * Node 22 still takes it for a `Request`; a later version does not, and
 * `new NextRequest(request)` then throws "Failed to parse URL from [object
 * Request]". This one is never taken for a `Request`, on any version.
 */
function asNextHandsIt(request: NextRequest): NextRequest {
  return new Proxy(request, {
    get(target, property) {
      const value: unknown = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
    getPrototypeOf: () => Object.prototype,
  });
}

/** One browser: its cookies, and what the site answers it. */
class Browser {
  constructor(private readonly cookies = new Map<string, string>()) {}

  /** The same cookies in another browser: a copied session. */
  copy(): Browser {
    return new Browser(new Map(this.cookies));
  }

  get sessionCookie(): string | undefined {
    return this.cookies.get(SESSION_COOKIE);
  }

  holdToken(token: string): this {
    this.cookies.set(SESSION_COOKIE, token);
    return this;
  }

  has(name: string): boolean {
    return this.cookies.has(name);
  }

  private headers(): Headers {
    const cookie = [...this.cookies]
      .map(([name, value]) => `${name}=${value}`)
      .join("; ");
    return new Headers({
      cookie,
      host: "localhost:3000",
      // Next.js always sets it; Auth.js names its cookie after it.
      "x-forwarded-proto": "http",
      "user-agent": FIREFOX,
      "x-vercel-ip-country": "FR",
      "x-real-ip": "203.0.113.7",
    });
  }

  private async send(path: string, form?: Record<string, string>) {
    requestHeaders.current = this.headers();
    const headers = this.headers();
    if (form) headers.set("content-type", "application/x-www-form-urlencoded");
    const request = new NextRequest(`${ORIGIN}${path}`, {
      method: form ? "POST" : "GET",
      headers,
      body: form ? new URLSearchParams(form) : undefined,
    });
    const handled = asNextHandsIt(request);
    const response = await (form ? route.POST(handled) : route.GET(handled));
    for (const header of response.headers.getSetCookie()) {
      const [pair = ""] = header.split(";");
      const separator = pair.indexOf("=");
      const value = pair.slice(separator + 1);
      if (value === "") this.cookies.delete(pair.slice(0, separator));
      else this.cookies.set(pair.slice(0, separator), value);
    }
    return response;
  }

  private async post(path: string, form: Record<string, string>) {
    const csrf: unknown = await (await this.send("/api/auth/csrf")).json();
    const csrfToken = String(Reflect.get(Object(csrf), "csrfToken"));
    return this.send(path, { ...form, csrfToken });
  }

  async signIn(userId: string, password = PASSWORD): Promise<this> {
    await this.post("/api/auth/callback/credentials", {
      email: `${userId}@test.com`,
      password,
    });
    return this;
  }

  signOut() {
    return this.post("/api/auth/signout", {});
  }

  /** What every page asks once it is open. */
  async openPage(): Promise<unknown> {
    return (await this.send("/api/auth/session")).json();
  }

  /** @returns 200, or the status that refuses this browser */
  async callApi(): Promise<number> {
    requestHeaders.current = this.headers();
    const { error } = await requireAuth();
    return error?.status ?? 200;
  }

  /** @returns 200 when this browser may change the password, or the refusing status */
  async mayChangePassword(): Promise<number> {
    requestHeaders.current = this.headers();
    return (await requireAuthToChangePassword()).error?.status ?? 200;
  }

  /** @returns when the server last had a proof that the owner is there */
  async provenAt(): Promise<number | undefined> {
    requestHeaders.current = this.headers();
    return (await requireAuth()).session?.provenAt;
  }

  /** Gives the password again, in this browser only. */
  async reauthenticate(password: string): Promise<number> {
    requestHeaders.current = this.headers();
    const request = new NextRequest(`${ORIGIN}/api/user/reauth`, {
      method: "POST",
      headers: this.headers(),
      body: JSON.stringify({ password }),
    });
    return (await reauth.POST(asNextHandsIt(request))).status;
  }

  async viewerId(): Promise<string | null> {
    requestHeaders.current = this.headers();
    return readViewerId();
  }
}

/** A session cookie as the version before the registry issued it. */
function oldToken(userId: string, issued: number = Date.now()) {
  vi.setSystemTime(issued);
  return encode({
    token: { id: userId, sub: userId, email: `${userId}@test.com` },
    secret: SECRET,
    salt: SESSION_COOKIE,
    maxAge: (7 * DAY) / 1000,
  });
}

function read(cookie: string | undefined): Promise<JWT | null> {
  return decode({ token: cookie, secret: SECRET, salt: SESSION_COOKIE });
}

beforeAll(async () => {
  vi.stubEnv("AUTH_SECRET", SECRET);
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", undefined);
  vi.stubEnv("AUTH_TRUST_HOST", "true");
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  vi.spyOn(console, "warn").mockImplementation(() => undefined);
  route = await import("./route");
  reauth = await import("@/app/api/user/reauth/route");
  ({ requireAuth, requireAuthToChangePassword } =
    await import("@/lib/auth/helpers"));
  ({ readViewerId } =
    await import("@/lib/auth/session-registry/current-session"));
  ({ edgeAuthConfig } = await import("@/lib/auth/edge-config"));
  const password = await passwordHasher.hash(PASSWORD);
  for (const id of ["ada", "grace"]) {
    const account = aSessionAccount(id);
    db.users.set(id, { ...account, password });
  }
});

beforeEach(async () => {
  vi.useFakeTimers({ now: START, toFake: ["Date"] });
  for (const id of ["ada", "grace"]) {
    registry().deleteAccount(id);
    registry().addAccount(aSessionAccount(id));
  }
});

afterEach(() => {
  db.outage.isDown = false;
  vi.useRealTimers();
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("a sign-in", () => {
  it("writes one session: how, from what and until when, and no address", async () => {
    const browser = await new Browser().signIn("ada");

    expect(await browser.callApi()).toBe(200);
    const [session, ...others] = registry().sessions();
    expect(others).toEqual([]);
    expect(session).toMatchObject({
      userId: "ada",
      method: "password",
      browser: "firefox",
      os: "windows",
      country: "FR",
      createdAt: new Date(START),
      reauthenticatedAt: new Date(START),
      absoluteExpiresAt: new Date(START + 30 * DAY),
    });
    expect(session?.sid).toMatch(/^[0-9a-f]{32}$/);
    const stored = JSON.stringify(session);
    expect(stored).not.toContain("203.0.113.7");
    expect(stored).not.toContain("Mozilla");
    expect(stored).not.toContain(browser.sessionCookie);
  });

  it("never tells the browser's scripts which session it is", async () => {
    const browser = await new Browser().signIn("ada");
    const told = JSON.stringify(await browser.openPage());

    expect(told).toContain("ada@test.com");
    expect(told).not.toContain(registry().sessions()[0]?.sid);
    expect(told).not.toContain("registration");
  });

  it("knows the browser again, under another name for another account", async () => {
    const browser = await new Browser().signIn("ada");
    await browser.signOut();
    await browser.signIn("ada");
    await browser.signIn("grace");
    await new Browser().signIn("ada");

    const [first, second, grace, elsewhere] = registry()
      .sessions()
      .map(({ deviceId }) => deviceId);
    expect(first).toEqual(expect.any(String));
    expect(second).toBe(first);
    expect(grace).not.toBe(first);
    expect(elsewhere).not.toBe(first);
  });

  it("gives no device cookie when the password is wrong", async () => {
    db.users.set("typo", {
      ...aSessionAccount("typo"),
      password: "not a hash of the password",
    });
    const browser = await new Browser().signIn("typo");

    expect(browser.sessionCookie).toBeUndefined();
    expect(browser.has("mab.device")).toBe(false);
  });

  it("succeeds while the registry fails, and gets its row at the next page", async () => {
    vi.spyOn(registry().store, "open").mockRejectedValueOnce(
      new Error("no answer")
    );
    const browser = await new Browser().signIn("ada");

    expect(await browser.callApi()).toBe(200);
    expect(registry().sessions()).toEqual([]);
    await browser.openPage();
    expect(registry().sessions()).toHaveLength(1);
    expect(await browser.callApi()).toBe(200);
  });
});

describe("a session that is ended", () => {
  it("is refused with its old cookie after the sign-out, everywhere", async () => {
    const browser = await new Browser().signIn("ada");
    const thief = browser.copy();
    expect(await thief.callApi()).toBe(200);

    await browser.signOut();

    expect(browser.sessionCookie).toBeUndefined();
    expect(await thief.callApi()).toBe(401);
    expect(await thief.viewerId()).toBeNull();
    expect(registry().sessions()).toMatchObject([
      { revokedAt: new Date(START), revokedReason: "signed-out" },
    ]);
  });

  it("clears the cookie of a browser that still holds it", async () => {
    const browser = await new Browser().signIn("ada");
    const other = browser.copy();
    await browser.signOut();

    expect(await other.openPage()).toBeNull();
    expect(other.sessionCookie).toBeUndefined();
  });

  it("leaves the player's other devices signed in", async () => {
    const laptop = await new Browser().signIn("ada");
    const phone = await new Browser().signIn("ada");

    await laptop.signOut();

    expect(await phone.callApi()).toBe(200);
  });

  it("ends with its account, on every device", async () => {
    const laptop = await new Browser().signIn("ada");
    const phone = await new Browser().signIn("ada");

    registry().deleteAccount("ada");

    expect(await laptop.callApi()).toBe(401);
    expect(await phone.callApi()).toBe(401);
    expect(await phone.openPage()).toBeNull();
    expect(registry().sessions()).toEqual([]);
  });

  it("is refused in the browser tests' mode too, which only signs in a browser without a session", async () => {
    vi.stubEnv("PLAYWRIGHT_TEST", "1");
    try {
      const browser = await new Browser().signIn("ada");
      const copy = browser.copy();
      await browser.signOut();

      expect(await copy.callApi()).toBe(401);
    } finally {
      vi.stubEnv("PLAYWRIGHT_TEST", "0");
    }
  });
});

describe("a password given again", () => {
  it("proves this session only, and moves no other date", async () => {
    const laptop = await new Browser().signIn("ada");
    const phone = await new Browser().signIn("ada");
    expect(await laptop.provenAt()).toBe(START);

    const later = START + DAY;
    vi.setSystemTime(later);
    expect(await laptop.reauthenticate("not the password")).toBe(403);
    expect(await laptop.provenAt()).toBe(START);
    expect(await laptop.reauthenticate(PASSWORD)).toBe(200);

    expect(await laptop.provenAt()).toBe(later);
    expect(await phone.provenAt()).toBe(START);
    expect(registry().sessions()[0]).toMatchObject({
      reauthenticatedAt: new Date(later),
      absoluteExpiresAt: new Date(START + 30 * DAY),
    });
  });

  it("cannot bring back a session that was ended", async () => {
    const browser = await new Browser().signIn("ada");
    const copy = browser.copy();
    await browser.signOut();

    expect(await copy.reauthenticate(PASSWORD)).toBe(401);
    expect(await copy.callApi()).toBe(401);
  });
});

describe("signing in again in the same browser", () => {
  it("ends the session it replaces, which no cookie of that browser names any more", async () => {
    const browser = await new Browser().signIn("ada");
    const copy = browser.copy();
    const phone = await new Browser().signIn("ada");

    vi.setSystemTime(START + HOUR);
    await browser.signIn("ada");

    expect(await browser.callApi()).toBe(200);
    expect(await phone.callApi()).toBe(200);
    expect(await copy.callApi()).toBe(401);
    expect(
      registry()
        .sessions()
        .map(({ revokedReason }) => revokedReason)
    ).toEqual(["replaced", null, null]);
  });

  it("leaves another account's session on that browser alone", async () => {
    const browser = await new Browser().signIn("ada");
    const ada = browser.copy();

    await browser.signIn("grace");

    expect(await ada.callApi()).toBe(200);
  });
});

describe("the security log", () => {
  it("notes a sign-in: how and from what, and no address", async () => {
    await new Browser().signIn("ada");

    const [event, ...others] = registry().events();
    expect(others).toEqual([]);
    expect(event).toEqual({
      userId: "ada",
      type: "sign-in",
      method: "password",
      browser: "firefox",
      os: "windows",
      country: "FR",
      at: new Date(START),
    });
  });

  it("forgets what is older than 90 days at a later sign-in", async () => {
    await new Browser().signIn("ada");
    vi.setSystemTime(START + 90 * DAY + 1);
    await new Browser().signIn("grace");

    expect(registry().events()).toMatchObject([{ userId: "grace" }]);
  });

  it("never holds a sign-in back when it cannot be written", async () => {
    vi.spyOn(registry().eventLog, "record").mockRejectedValueOnce(
      new Error("no answer")
    );

    expect(await (await new Browser().signIn("ada")).callApi()).toBe(200);
  });
});

describe("the limits of a session", () => {
  it("lasts while it is used, and 30 days at most", async () => {
    const browser = await new Browser().signIn("ada");
    for (let day = 6; day < 30; day += 6) {
      vi.setSystemTime(START + day * DAY);
      await browser.openPage();
      expect(await browser.callApi()).toBe(200);
    }
    vi.setSystemTime(START + 30 * DAY - 1000);
    expect(await browser.callApi()).toBe(200);

    vi.setSystemTime(START + 30 * DAY);
    expect(await browser.callApi()).toBe(401);
  });

  it("tells the browser the end that comes first, for a deck saved offline", async () => {
    const browser = await new Browser().signIn("ada");
    expect(await browser.openPage()).toMatchObject({
      expires: new Date(START + 7 * DAY).toISOString(),
    });
    for (const day of [6, 12, 18, 24]) {
      vi.setSystemTime(START + day * DAY);
      await browser.openPage();
    }
    expect(await browser.openPage()).toMatchObject({
      expires: new Date(START + 30 * DAY).toISOString(),
    });
  });

  it("notes its last use at most once an hour", async () => {
    const touch = vi.spyOn(registry().store, "touch");
    const browser = await new Browser().signIn("ada");
    vi.setSystemTime(START + HOUR - 1);
    await browser.callApi();
    expect(touch).not.toHaveBeenCalled();

    vi.setSystemTime(START + HOUR);
    await browser.callApi();
    await browser.callApi();
    expect(touch).toHaveBeenCalledTimes(1);
    expect(registry().sessions()).toMatchObject([
      { lastSeenAt: new Date(START + HOUR) },
    ]);
    touch.mockRestore();
  });

  it("deletes the rows of sessions that expired 30 days ago when someone signs in", async () => {
    await new Browser().signIn("ada");
    vi.setSystemTime(START + 60 * DAY);
    await new Browser().signIn("grace");
    expect(registry().sessions()).toHaveLength(2);

    vi.setSystemTime(START + 60 * DAY + 1);
    await new Browser().signIn("grace");
    expect(
      registry()
        .sessions()
        .map(({ userId }) => userId)
    ).toEqual(["grace", "grace"]);
  });
});

// I-61 requirement 5.4.
describe("a sign-in with a leaked password", () => {
  const setPassword = async (userId: string, password: string) =>
    db.users.set(userId, {
      ...aSessionAccount(userId),
      password: await passwordHasher.hash(password),
    });

  beforeEach(() => setPassword("ada", LEAKED));
  afterEach(() => setPassword("ada", PASSWORD));

  it("opens the change of password and nothing else", async () => {
    const browser = await new Browser().signIn("ada", LEAKED);

    expect(await browser.callApi()).toBe(403);
    expect(await browser.viewerId()).toBeNull();
    expect(await browser.reauthenticate(LEAKED)).toBe(403);
    expect(await browser.mayChangePassword()).toBe(200);
  });

  it("tells the browser that a change is due, and nothing of the hash", async () => {
    const browser = await new Browser().signIn("ada", LEAKED);
    const mark = (await read(browser.sessionCookie))?.leakedHashMark;
    const told = await browser.openPage();

    expect(mark).toMatch(/^[0-9a-f]{64}$/);
    expect(told).toMatchObject({
      user: { id: "ada" },
      passwordChangeDue: true,
    });
    expect(JSON.stringify(told)).not.toContain(mark);
  });

  it("opens everything once the password is another one, on every device", async () => {
    const browser = await new Browser().signIn("ada", LEAKED);
    const phone = await new Browser().signIn("ada", LEAKED);

    await setPassword("ada", PASSWORD);

    expect(await browser.callApi()).toBe(200);
    expect(await phone.callApi()).toBe(200);
    // The next page opened takes the limit out of the cookie, for the middleware.
    const told = await browser.openPage();
    expect(told).toMatchObject({ user: { id: "ada" } });
    expect(told).not.toHaveProperty("passwordChangeDue");
    expect(await read(browser.sessionCookie)).not.toHaveProperty(
      "leakedHashMark"
    );
  });

  it("stays limited when the middleware issues its token again", async () => {
    const browser = await new Browser().signIn("ada", LEAKED);
    const token = await read(browser.sessionCookie);
    const again = { token: { ...token }, user: undefined } as unknown;
    const kept = edgeAuthConfig.callbacks.jwt(
      again as Parameters<typeof edgeAuthConfig.callbacks.jwt>[0]
    );
    browser.holdToken(
      await encode({ token: kept, secret: SECRET, salt: SESSION_COOKIE })
    );

    expect(await browser.callApi()).toBe(403);
  });

  it("does not limit the sessions opened before it, nor another account", async () => {
    await setPassword("ada", PASSWORD);
    const before = await new Browser().signIn("ada");
    const grace = await new Browser().signIn("grace");
    await setPassword("ada", LEAKED);
    await new Browser().signIn("ada", LEAKED);

    expect(await before.callApi()).toBe(200);
    expect(await grace.callApi()).toBe(200);
  });

  it("limits nothing where the password could not be changed", async () => {
    vi.spyOn(registry().eventLog, "latest").mockRejectedValueOnce(
      new Error("no table")
    );
    const browser = await new Browser().signIn("ada", LEAKED);

    expect(await browser.callApi()).toBe(200);
  });

  it("neither opens nor ends when the database does not answer", async () => {
    const browser = await new Browser().signIn("ada", LEAKED);
    db.outage.isDown = true;

    await expect(browser.callApi()).rejects.toThrow("The database is down");
    expect(await browser.openPage()).toMatchObject({ passwordChangeDue: true });

    db.outage.isDown = false;
    expect(await browser.callApi()).toBe(403);
  });

  it("is refused like any other wrong password for an account that has another, and asks nobody", async () => {
    const warn = vi.mocked(console.warn);
    warn.mockClear();
    const browser = await new Browser().signIn("grace", LEAKED);

    expect(browser.sessionCookie).toBeUndefined();
    expect(warn).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.stringContaining("Leaked passwords"),
      expect.anything()
    );
  });
});

describe("a session opened before the registry", () => {
  it("stays signed in, and gets its row when a page opens", async () => {
    const browser = new Browser().holdToken(await oldToken("ada"));

    expect(await browser.callApi()).toBe(200);
    expect(await browser.openPage()).toMatchObject({ user: { id: "ada" } });
    expect(await browser.callApi()).toBe(200);
    expect(registry().sessions()).toMatchObject([
      { userId: "ada", method: null, browser: "firefox" },
    ]);

    vi.setSystemTime(START + 6 * DAY);
    await browser.openPage();
    vi.setSystemTime(START + 12 * DAY);
    expect(await browser.callApi()).toBe(200);
  });

  it("gets one row when several tabs open at once", async () => {
    const tab = new Browser().holdToken(await oldToken("ada"));
    await Promise.all([tab.copy().openPage(), tab.copy().openPage()]);

    expect(registry().sessions()).toHaveLength(1);
  });

  it("keeps its name when the middleware issues its token again first", async () => {
    const token = await read(await oldToken("ada"));
    if (token === null) throw new Error("The old token cannot be read");
    // Auth.js leaves the user out when it only issues the token again.
    const again = { token: { ...token }, user: undefined } as unknown;
    const kept = edgeAuthConfig.callbacks.jwt(
      again as Parameters<typeof edgeAuthConfig.callbacks.jwt>[0]
    );

    expect(kept).toMatchObject({
      sid: token.jti,
      unregisteredUntil: START + 7 * DAY,
    });
  });

  it("is refused with its old cookie after the sign-out, row or not", async () => {
    const registered = new Browser().holdToken(await oldToken("ada"));
    const firstCopy = registered.copy();
    await registered.openPage();
    await registered.signOut();
    expect(await firstCopy.callApi()).toBe(401);

    const unregistered = new Browser().holdToken(await oldToken("ada"));
    const secondCopy = unregistered.copy();
    await unregistered.signOut();
    expect(await secondCopy.callApi()).toBe(401);
  });

  it("does not stand without a row past the seven days its own version gave it", async () => {
    // The middleware can issue it again for ever; only a page gives it a row.
    const token = await encode({
      token: {
        id: "ada",
        sid: "never-registered",
        unregisteredUntil: START + 7 * DAY,
      },
      secret: SECRET,
      salt: SESSION_COOKIE,
      maxAge: (60 * DAY) / 1000,
    });
    const browser = new Browser().holdToken(token);
    vi.setSystemTime(START + 7 * DAY - 1);
    expect(await browser.callApi()).toBe(200);

    vi.setSystemTime(START + 7 * DAY);
    expect(await browser.callApi()).toBe(401);
  });
});

describe("a rollback to the version before the registry", () => {
  it("keeps the player signed in then, and after the registry is back", async () => {
    const browser = await new Browser().signIn("ada");
    const token = await read(browser.sessionCookie);
    // All that version reads of a token.
    expect(token).toMatchObject({ id: "ada", signedInAt: START });

    // It issues the token again as it is, under a new `jti`.
    vi.setSystemTime(START + DAY);
    browser.holdToken(
      await encode({
        token: token ?? undefined,
        secret: SECRET,
        salt: SESSION_COOKIE,
      })
    );
    expect(await browser.callApi()).toBe(200);
    expect(registry().sessions()).toHaveLength(1);
  });
});

describe("a database that does not answer", () => {
  it("neither serves nor signs out: the request fails and the cookie stays", async () => {
    const browser = await new Browser().signIn("ada");
    db.outage.isDown = true;

    await expect(browser.callApi()).rejects.toThrow("The database is down");
    await expect(browser.viewerId()).rejects.toThrow("The database is down");
    expect(await browser.openPage()).toMatchObject({ user: { id: "ada" } });
    expect(browser.sessionCookie).toBeDefined();

    db.outage.isDown = false;
    expect(await browser.callApi()).toBe(200);
  });

  it("still signs the browser out", async () => {
    const browser = await new Browser().signIn("ada");
    db.outage.isDown = true;

    await browser.signOut();

    expect(browser.sessionCookie).toBeUndefined();
  });

  it("goes on when only the last use cannot be written", async () => {
    const browser = await new Browser().signIn("ada");
    vi.spyOn(registry().store, "touch").mockRejectedValueOnce(
      new Error("no answer")
    );
    vi.setSystemTime(START + 2 * HOUR);

    expect(await browser.callApi()).toBe(200);
  });
});
