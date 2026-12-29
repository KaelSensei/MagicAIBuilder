// @vitest-environment node
/**
 * The second step through the real `/api/auth` route (I-61 requirement 4.4):
 * no path opens a session before it is passed, and none goes round it. The real
 * Auth.js, its adapter and the registry run; only the database, Next's
 * `headers()` and Google's two endpoints are stand-ins.
 */
import { createHash, randomBytes } from "node:crypto";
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
} from "@/lib/auth/google-link/testing/fake-google";
import type { GoogleAccountRows } from "@/lib/auth/google-link/testing/google-accounts-client";
import { passwordHasher } from "@/lib/auth/password-hash";
import {
  aSessionAccount,
  type InMemorySessionStore,
} from "@/lib/auth/session-registry/testing/in-memory-session-store";
import { AuthBrowser, TEST_ORIGIN } from "@/lib/auth/testing/auth-browser";
import { sealSecret, secretKeyFrom } from "@/lib/auth/two-step/secret-box";
import type { InMemoryTwoStep } from "@/lib/auth/two-step/testing/in-memory-two-step-store";
import { codeAt, stepAt } from "@/lib/auth/two-step/totp";
import { recoveryCodeHash } from "@/lib/auth/two-step/recovery-codes";

const PASSWORD = "a-long-test-password";
const HOUR = 3_600_000;
const STEP = 30_000;
const KEY = randomBytes(32).toString("base64");
const SECRET = randomBytes(20);
const RECOVERY_CODE = "0123AB-CDEFGH-JKMNPQ-RSTVWX";
const PENDING_COOKIE = "mab.second-step";

const TWO_STEP_PAGE = `${TEST_ORIGIN}/auth/two-step?callbackUrl=`;
const DECKS = `${TEST_ORIGIN}/decks`;
const refused = (code: string) =>
  `${TEST_ORIGIN}/auth/signin?error=CredentialsSignin&code=${code}`;

interface Database extends GoogleAccountRows {
  registry: InMemorySessionStore | null;
  twoStep: InMemoryTwoStep | null;
  /** What reading an account's app answers instead of the row. */
  factorError: Error | null;
}

const { db, next } = vi.hoisted(() => {
  const db: Database = {
    users: new Map(),
    accounts: [],
    registry: null,
    twoStep: null,
    factorError: null,
  };
  return { db, next: { headers: new Headers() } };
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
  const { inMemoryTwoStep } =
    await import("@/lib/auth/two-step/testing/in-memory-two-step-store");
  const { twoStepClient } =
    await import("@/lib/auth/two-step/testing/two-step-client");
  const registry = inMemorySessionStore();
  const twoStep = inMemoryTwoStep(registry);
  db.registry = registry;
  db.twoStep = twoStep;
  const sessions = googleAccountsClient(
    db,
    inMemoryChallengeStore(),
    sessionRegistryClient(registry),
    (userId) => registry.addAccount(aSessionAccount(userId))
  );
  const { members, closePending } = twoStepClient(twoStep);
  const { totpFactor } = members;
  return stubPrisma(await importOriginal(), {
    ...sessions,
    ...members,
    totpFactor: {
      ...totpFactor,
      findUnique: async (
        query: Parameters<typeof totpFactor.findUnique>[0]
      ) => {
        if (db.factorError) throw db.factorError;
        return totpFactor.findUnique(query);
      },
    },
    $queryRaw: (statement: unknown, first: string, second: string) =>
      String(statement).includes('"PendingSignIn"')
        ? closePending(first)
        : sessions.$queryRaw(statement, first, second),
    // The recovery code's store logs with it: one fake does both.
    $transaction: (run: (tx: unknown) => Promise<unknown>) =>
      run({
        ...sessions,
        ...members,
        securityEvent: { create: async () => ({}) },
      }),
  });
});

vi.mock(import("next/headers"), async (importOriginal) => ({
  ...(await importOriginal()),
  headers: async () => next.headers,
}));

const google = fakeGoogle();
let route: typeof import("./route");
let hash: string;
let visitors = 0;
/** When the test starts: an hour after the one before, whose failures no longer slow it. */
let start = Date.parse("2026-12-28T10:00:00.000Z");

function held() {
  const { registry, twoStep } = db;
  if (!registry || !twoStep) throw new Error("The database is not set up");
  return { registry, twoStep };
}

/** A browser on a network of its own, unless one is given. */
class Browser extends AuthBrowser {
  constructor(ip = `198.51.100.${(visitors += 1)}`) {
    const onRequest = (headers: Headers) => void (next.headers = headers);
    super({ route, onRequest, ip });
  }

  get pendingCookie(): string | undefined {
    return this.cookies.get(PENDING_COOKIE);
  }

  hold(name: string, value: string): void {
    this.cookies.set(name, value);
  }

  submitPassword(password = PASSWORD): Promise<Response> {
    return this.submit("/api/auth/callback/credentials", {
      email: "ada@example.com",
      password,
      callbackUrl: DECKS,
    });
  }

  submitCode(code: string): Promise<Response> {
    return this.submit("/api/auth/callback/second-step", {
      code,
      callbackUrl: DECKS,
    });
  }

  /** @returns where the site sends the browser once it read the password */
  async withPassword(password?: string): Promise<string | null> {
    return (await this.submitPassword(password)).headers.get("location");
  }

  /** @returns where the site sends the browser once it read the code */
  async giveCode(code: string): Promise<string | null> {
    return (await this.submitCode(code)).headers.get("location");
  }
}

const appCode = (drift = 0) => codeAt(SECRET, stepAt(new Date()) + drift);
const sessions = () => held().registry.sessions();
const typesOf = () =>
  held()
    .registry.events()
    .map(({ type }) => type);

/** Turns two-step on for ada, with one recovery code. */
async function turnOn(): Promise<void> {
  const current = secretKeyFrom(KEY);
  if (!current) throw new Error("Not a key");
  const { store } = held().twoStep;
  const sealed = sealSecret({ current, previous: null }, "ada", SECRET);
  await store.begin("ada", sealed, new Date());
  await store.confirm({
    userId: "ada",
    sid: "here",
    secretCiphertext: sealed.secretCiphertext,
    step: 1,
    codeHashes: [recoveryCodeHash(RECOVERY_CODE) ?? ""],
    endOtherSessions: false,
    place: { browser: null, os: null, country: null },
    at: new Date(),
  });
}

beforeAll(async () => {
  vi.stubEnv("AUTH_SECRET", "test-secret-with-at-least-32-characters");
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", undefined);
  vi.stubEnv("AUTH_TRUST_HOST", "true");
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  vi.stubEnv("GOOGLE_CLIENT_ID", TEST_GOOGLE_CLIENT);
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "test-google-secret");
  vi.stubGlobal("fetch", google.fetch);
  route = await import("./route");
  hash = await passwordHasher.hash(PASSWORD);
});

beforeEach(async () => {
  start += HOUR;
  vi.stubEnv("TWO_STEP_KEY", KEY);
  vi.useFakeTimers({ now: start, toFake: ["Date"] });
  for (const level of ["warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation(() => undefined);
  }
  db.factorError = null;
  db.accounts.length = 0;
  db.accounts.push({
    userId: "ada",
    provider: "google",
    providerAccountId: "google-ada",
  });
  google.signIn({ sub: "google-ada", email: "ada@example.com", name: "Ada" });
  const { registry, twoStep } = held();
  registry.deleteAccount("ada");
  await twoStep.store.turnOff({
    userId: "ada",
    sid: "here",
    endOtherSessions: false,
    place: { browser: null, os: null, country: null },
    at: new Date(),
  });
  registry.deleteAccount("ada");
  const row = { id: "ada", name: "Ada", email: "ada@example.com", image: null };
  db.users.set("ada", { ...row, emailVerified: null, password: hash });
  twoStep.addHolder(row);
  registry.addAccount(aSessionAccount("ada"));
});

afterEach(() => void vi.useRealTimers());

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("a first step on an account with two-step on", () => {
  beforeEach(turnOn);

  it.each<[string, (browser: Browser) => Promise<string | null>, string]>([
    // The form knows where the player was going; Auth.js's cookie does not.
    ["the right password", (browser) => browser.withPassword(), "/"],
    ["Google", (browser) => browser.throughGoogle(), "/decks"],
  ])(
    "opens no session with %s, and asks for the code",
    async (_how, signIn, going) => {
      const browser = new Browser();

      expect(await signIn(browser)).toBe(
        `${TWO_STEP_PAGE}${encodeURIComponent(going)}`
      );

      expect(browser.sessionCookie).toBeUndefined();
      expect(sessions()).toEqual([]);
      expect(typesOf()).not.toContain("sign-in");
    }
  );

  it("tells a wrong password nothing of the second step", async () => {
    const browser = new Browser();
    expect(await browser.withPassword("not the password")).toBe(
      refused("credentials")
    );
    expect(browser.pendingCookie).toBeUndefined();
    expect(held().twoStep.waiting()).toEqual([]);
  });

  it("keeps only a digest of the token, in a cookie scripts cannot read", async () => {
    const browser = new Browser();
    const response = await browser.submitPassword();
    const cookie = response.headers
      .getSetCookie()
      .find((header) => header.startsWith(`${PENDING_COOKIE}=`));
    expect(cookie).toMatch(
      /^mab\.second-step=[0-9a-f]{32}; Path=\/api\/auth\/callback\/second-step; Max-Age=300; HttpOnly; SameSite=Strict$/
    );
    expect(response.headers.get("location")).not.toContain(
      browser.pendingCookie
    );
    expect(
      held()
        .twoStep.waiting()
        .map(({ tokenHash }) => tokenHash)
    ).toEqual([
      createHash("sha256")
        .update(browser.pendingCookie ?? "")
        .digest("hex"),
    ]);
  });

  it("never takes the token a browser brought", async () => {
    const browser = new Browser();
    const planted = "0".repeat(32);
    browser.hold(PENDING_COOKIE, planted);
    await browser.withPassword();
    expect(browser.pendingCookie).not.toBe(planted);
  });

  it("is refused when the account's app cannot be read", async () => {
    db.factorError = new Error("The database is down");
    const browser = new Browser();
    expect(await browser.withPassword()).toBe(
      `${TEST_ORIGIN}/auth/signin?error=AccessDenied`
    );
    expect(sessions()).toEqual([]);
  });
});

describe("an account without two-step", () => {
  it("signs in as before", async () => {
    expect(await new Browser().withPassword()).toBe(DECKS);
    expect(await new Browser().throughGoogle()).toBe(DECKS);
    expect(sessions().map(({ method }) => method)).toEqual([
      "password",
      "google",
    ]);
  });

  it("signs in before the migration", async () => {
    db.factorError = Object.assign(new Error("No table"), { code: "P2021" });
    expect(await new Browser().withPassword()).toBe(DECKS);
  });
});

describe("the second step", () => {
  beforeEach(turnOn);

  it.each([
    ["password", (browser: Browser) => browser.withPassword()],
    ["google", (browser: Browser) => browser.throughGoogle()],
  ] as const)("opens the session a %s asked for", async (method, signIn) => {
    const browser = new Browser();
    await signIn(browser);

    expect(await browser.giveCode(appCode())).toBe(DECKS);

    expect(browser.sessionCookie).toBeDefined();
    expect(browser.pendingCookie).toBeUndefined();
    expect(sessions()).toHaveLength(1);
    expect(sessions()[0]).toMatchObject({
      userId: "ada",
      method,
      reauthenticatedAt: new Date(start),
    });
    expect(held().twoStep.waiting()).toEqual([]);
    expect(typesOf().at(-1)).toBe("sign-in");
  });

  it("is nothing without the first", async () => {
    const browser = new Browser();
    expect(await browser.giveCode(appCode())).toBe(refused("expired"));
    browser.hold(PENDING_COOKIE, "0".repeat(32));
    expect(await browser.giveCode(appCode())).toBe(refused("expired"));
    expect(sessions()).toEqual([]);
  });

  it("belongs to the browser of the first", async () => {
    await new Browser().withPassword();
    expect(await new Browser().giveCode(appCode())).toBe(refused("expired"));
    expect(sessions()).toEqual([]);
  });

  it("does not take a code twice, even for two browsers at once", async () => {
    const browsers = [new Browser(), new Browser(), new Browser()];
    for (const browser of browsers) await browser.withPassword();
    const code = appCode();
    const answers = await Promise.all(
      browsers.map((browser) => browser.giveCode(code))
    );
    expect(answers.filter((answer) => answer === DECKS)).toHaveLength(1);
    expect(sessions()).toHaveLength(1);
  });

  it("opens one session for one code sent several times", async () => {
    const browser = new Browser();
    await browser.withPassword();
    const code = appCode();
    await Promise.all([1, 2, 3].map(() => browser.giveCode(code)));
    expect(sessions()).toHaveLength(1);
  });

  it("does not serve again once it is passed", async () => {
    const browser = new Browser();
    await browser.withPassword();
    const pending = browser.pendingCookie ?? "";
    await browser.giveCode(appCode());
    vi.setSystemTime(start + STEP);
    browser.hold(PENDING_COOKIE, pending);
    expect(await browser.giveCode(appCode())).toBe(refused("expired"));
  });

  it("logs a wrong code, and leaves four more attempts", async () => {
    const browser = new Browser();
    await browser.withPassword();
    for (let attempt = 1; attempt <= 4; attempt += 1) {
      expect(await browser.giveCode("000000")).toBe(refused("wrong-code"));
    }
    expect(
      typesOf().filter((type) => type === "second-step-failed")
    ).toHaveLength(4);
    expect(await browser.giveCode(appCode())).toBe(DECKS);
  });

  it("ends after five wrong codes, whatever comes next", async () => {
    const browser = new Browser();
    await browser.withPassword();
    for (let attempt = 1; attempt <= 5; attempt += 1) {
      await browser.giveCode("000000");
    }
    expect(await browser.giveCode(RECOVERY_CODE)).toBe(refused("expired"));
    expect(sessions()).toEqual([]);
  });

  it("ends after five minutes", async () => {
    const browser = new Browser();
    await browser.withPassword();
    vi.setSystemTime(start + 5 * 60_000);
    expect(await browser.giveCode(appCode())).toBe(refused("expired"));
    expect(sessions()).toEqual([]);
  });

  it("takes a recovery code once", async () => {
    const browser = new Browser();
    await browser.withPassword();
    expect(await browser.giveCode(RECOVERY_CODE.toLowerCase())).toBe(DECKS);
    const later = new Browser();
    await later.withPassword();
    expect(await later.giveCode(RECOVERY_CODE)).toBe(refused("wrong-code"));
    expect(sessions()).toHaveLength(1);
  });
});

describe("without the server's key", () => {
  beforeEach(async () => {
    await turnOn();
    vi.stubEnv("TWO_STEP_KEY", "");
  });

  it("still opens nothing with the first step alone, and says why", async () => {
    const browser = new Browser();
    expect(await browser.withPassword()).toContain(TWO_STEP_PAGE);
    expect(await browser.giveCode(appCode())).toBe(
      refused("codes-unavailable")
    );
    expect(sessions()).toEqual([]);
  });

  it("lets the owner in with a recovery code", async () => {
    const browser = new Browser();
    await browser.withPassword();
    expect(await browser.giveCode(RECOVERY_CODE)).toBe(DECKS);
  });
});

describe("a stranger who knows the password", () => {
  beforeEach(turnOn);

  /** Fills the account's counter of failures, from one network after another. */
  async function fail(times: number): Promise<string | null> {
    let answer: string | null = null;
    for (let attempt = 0; attempt < times; attempt += 1) {
      const stranger = new Browser();
      await stranger.withPassword();
      answer = await stranger.giveCode("000000");
    }
    return answer;
  }

  it("is slowed down over all networks together", async () => {
    expect(await fail(6)).toBe(refused("wait"));
  });

  it("does not make the owner wait where they signed in before", async () => {
    const owner = new Browser();
    await owner.withPassword();
    await owner.giveCode(appCode());
    owner.forgetSession();
    vi.setSystemTime(start + STEP);
    await fail(7);
    await owner.withPassword();
    expect(await owner.giveCode(appCode())).toBe(DECKS);
  });

  it("does not stop a recovery code anywhere", async () => {
    await fail(7);
    const owner = new Browser();
    await owner.withPassword();
    expect(await owner.giveCode(RECOVERY_CODE)).toBe(DECKS);
  });

  it("does not make their own place known by the first step alone", async () => {
    const stranger = new Browser();
    for (let attempt = 0; attempt < 7; attempt += 1) {
      await stranger.withPassword();
      await stranger.giveCode("000000");
    }
    await stranger.withPassword();
    expect(await stranger.giveCode("000000")).toBe(refused("wait"));
    // Had it been known, its failures would count apart from the account's.
    const other = new Browser();
    await other.withPassword();
    expect(await other.giveCode("000000")).toBe(refused("wait"));
  });
});

it("logs and answers nothing of the code or the secret", async () => {
  await turnOn();
  const browser = new Browser();
  await browser.withPassword();
  const code = appCode();
  const response = await browser.submitCode("999999");
  await browser.giveCode(code);
  const written = JSON.stringify([
    vi.mocked(console.warn).mock.calls,
    vi.mocked(console.error).mock.calls,
    [...response.headers],
    await response.text(),
  ]);
  for (const secret of ["999999", code, SECRET.toString("base64"), KEY]) {
    expect(written).not.toContain(secret);
  }
});
