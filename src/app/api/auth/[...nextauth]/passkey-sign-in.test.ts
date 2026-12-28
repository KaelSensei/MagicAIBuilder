// @vitest-environment node
/**
 * Signing in with a passkey through the real routes: the options, then the
 * real Auth.js callback, the session registry and `requireAuth` (I-61 slice 8).
 * Only the database, Next's `headers()` and the authenticator are stand-ins.
 */
import { NextRequest } from "next/server";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import type { passkeyFixture as newFixture } from "@/lib/auth/passkeys/testing/passkey-fixture";
import {
  softAuthenticator,
  type Lies,
  type SoftAuthenticator,
} from "@/lib/auth/passkeys/testing/soft-authenticator";
import type { RequestOptions } from "@/lib/auth/passkeys/webauthn";
import { RATE_LIMITS } from "@/lib/rate-limit/limits";

const ORIGIN = "http://localhost:3000";

interface Database {
  fixture: ReturnType<typeof newFixture> | null;
  readonly outage: { isDown: boolean };
}

const { db, requestHeaders } = vi.hoisted(() => {
  const db: Database = { fixture: null, outage: { isDown: false } };
  return { db, requestHeaders: { current: new Headers() } };
});

vi.mock(import("@/lib/db/prisma"), async (importOriginal) => {
  const { stubPrisma } = await import("@/test/prisma-stub");
  const { sessionRegistryClient } =
    await import("@/lib/auth/session-registry/testing/session-registry-client");
  const { passkeyClient } =
    await import("@/lib/auth/passkeys/testing/passkey-client");
  const { passkeyFixture } =
    await import("@/lib/auth/passkeys/testing/passkey-fixture");
  const fixture = passkeyFixture();
  db.fixture = fixture;
  const sessions = sessionRegistryClient(fixture.registry, db.outage);
  const { members, takeChallenge } = passkeyClient(
    fixture.passkeys,
    fixture.ports.challenges
  );
  return stubPrisma(await importOriginal(), {
    ...sessions,
    ...members,
    // Two-step sign-in is on for everybody here: a passkey never asks for it.
    totpFactor: {
      findUnique: async () => ({
        secretCiphertext: "",
        keyId: "",
        confirmedAt: new Date(0),
      }),
    },
    $queryRaw: async (statement: unknown, first: string, second: string) => {
      if (!String(statement).includes('"AuthChallenge"')) {
        return sessions.$queryRaw(statement, first, second);
      }
      if (db.outage.isDown) throw new Error("The database is down");
      return takeChallenge(first);
    },
  });
});

vi.mock(import("next/headers"), async (importOriginal) => ({
  ...(await importOriginal()),
  headers: async () => requestHeaders.current,
}));

let auth: typeof import("./route");
let options: typeof import("@/app/api/auth/passkey/options/route");
let requireAuth: typeof import("@/lib/auth/helpers").requireAuth;

function fixture() {
  if (db.fixture === null) throw new Error("The database is not set up");
  return db.fixture;
}

/** One visitor: a browser with its cookies, on an address of its own. */
class Visitor {
  private readonly cookies = new Map<string, string>();
  constructor(private readonly ip: string) {}

  headers(): Headers {
    return new Headers({
      cookie: [...this.cookies].map((pair) => pair.join("=")).join("; "),
      host: "localhost:3000",
      "x-forwarded-proto": "http",
      "x-real-ip": this.ip,
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Firefox/140.0",
    });
  }

  private async send(path: string, form?: Record<string, string>) {
    const headers = this.headers();
    if (form) headers.set("content-type", "application/x-www-form-urlencoded");
    const request = new NextRequest(`${ORIGIN}${path}`, {
      method: form ? "POST" : "GET",
      headers,
      body: form && new URLSearchParams(form),
    });
    const response = await (form ? auth.POST(request) : auth.GET(request));
    for (const header of response.headers.getSetCookie()) {
      const [pair = ""] = header.split(";");
      const separator = pair.indexOf("=");
      this.cookies.set(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return response;
  }

  /** What the page asks when it opens. */
  askOptions(): Promise<Response> {
    return options.POST(
      new Request(`${ORIGIN}/api/auth/passkey/options`, {
        method: "POST",
        headers: this.headers(),
      })
    );
  }

  async optionsGiven(): Promise<RequestOptions> {
    return (await (await this.askOptions()).json()).options;
  }

  /** Shows an answer to Auth.js. @returns where it sends the browser */
  async show(assertion: string): Promise<string | null> {
    const csrf = await (await this.send("/api/auth/csrf")).json();
    const response = await this.send("/api/auth/callback/passkey", {
      csrfToken: csrf.csrfToken,
      callbackUrl: `${ORIGIN}/decks`,
      assertion,
    });
    return response.headers.get("location");
  }

  async signInWith(device: SoftAuthenticator, lies?: Lies) {
    return this.show(
      JSON.stringify(device.get(await this.optionsGiven(), lies))
    );
  }

  /** @returns the session the API sees, or undefined for a guest */
  async session() {
    requestHeaders.current = this.headers();
    return (await requireAuth()).session;
  }
}

let visitors = 0;
let visitor: Visitor;
let device: SoftAuthenticator;

beforeAll(async () => {
  vi.stubEnv("AUTH_SECRET", "test-secret-with-at-least-32-characters");
  vi.stubEnv("AUTH_URL", undefined);
  vi.stubEnv("NEXTAUTH_URL", undefined);
  vi.stubEnv("AUTH_TRUST_HOST", "true");
  vi.stubEnv("PLAYWRIGHT_TEST", "0");
  for (const level of ["warn", "error"] as const) {
    vi.spyOn(console, level).mockImplementation(() => undefined);
  }
  auth = await import("./route");
  options = await import("@/app/api/auth/passkey/options/route");
  ({ requireAuth } = await import("@/lib/auth/helpers"));
  device = await fixture().register("ada");
});

beforeEach(() => {
  db.outage.isDown = false;
  visitors += 1;
  visitor = new Visitor(`198.51.100.${visitors}`);
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const REFUSED = `${ORIGIN}/auth/signin?error=CredentialsSignin&code=credentials`;

describe("signing in with a passkey", () => {
  it("opens a session of the registry, proven, without a second step, and goes where the visitor was going", async () => {
    expect(await visitor.signInWith(device)).toBe(`${ORIGIN}/decks`);

    const session = await visitor.session();
    expect(session?.user).toMatchObject({ id: "ada", email: "ada@test.com" });
    expect(Date.now() - (session?.provenAt ?? 0)).toBeLessThan(60_000);
    const { registry } = fixture();
    expect(registry.sessions().at(-1)).toMatchObject({
      userId: "ada",
      method: "passkey",
      browser: "firefox",
      revokedAt: null,
    });
    expect(registry.events().at(-1)).toMatchObject({
      type: "sign-in",
      method: "passkey",
    });
  });

  it("answers alike for a wrong signature, a credential nobody has and what is no answer", async () => {
    const stranger = softAuthenticator();
    stranger.create(await fixture().creationFor({ userId: "ada", sid: "any" }));

    expect(await visitor.signInWith(device, { forged: true })).toBe(REFUSED);
    expect(await visitor.signInWith(stranger)).toBe(REFUSED);
    expect(await visitor.show("not JSON")).toBe(REFUSED);
    expect(await visitor.show("x".repeat(20_000))).toBe(REFUSED);
    expect(await visitor.session()).toBeUndefined();
  });

  it("refuses an answer shown a second time, in another browser too", async () => {
    const answer = JSON.stringify(device.get(await visitor.optionsGiven()));
    expect(await visitor.show(answer)).toBe(`${ORIGIN}/decks`);

    const thief = new Visitor("198.51.100.250");

    expect(await thief.show(answer)).toBe(REFUSED);
    expect(await thief.session()).toBeUndefined();
  });

  it("believes the configured address, not the one a request names", async () => {
    const answer = device.get(await visitor.optionsGiven(), {
      origin: "https://evil.test",
      rpId: "evil.test",
    });
    vi.spyOn(visitor, "headers").mockReturnValue(
      new Headers({
        ...Object.fromEntries(visitor.headers()),
        host: "evil.test",
      })
    );

    expect(await visitor.show(JSON.stringify(answer))).not.toContain("/decks");
    expect(fixture().registry.sessions().at(-1)?.userId).toBe("ada");
  });

  it("does not call a silent database a wrong passkey", async () => {
    const answer = JSON.stringify(device.get(await visitor.optionsGiven()));
    db.outage.isDown = true;

    expect(await visitor.show(answer)).toContain("error=Configuration");
  });

  it("stops one address after too many tries, and no other", async () => {
    for (let sent = 0; sent < RATE_LIMITS["passkey-sign-in"].requests; sent++) {
      await visitor.show("{}");
    }

    expect(await visitor.signInWith(device)).toBe(REFUSED);
    expect(await new Visitor("198.51.100.251").signInWith(device)).toBe(
      `${ORIGIN}/decks`
    );
  });
});

describe("POST /api/auth/passkey/options", () => {
  it("gives every visitor the same question, with a challenge of its own", async () => {
    const one = await visitor.optionsGiven();
    const other = await new Visitor("198.51.100.252").optionsGiven();

    expect({ ...other, challenge: "" }).toEqual({ ...one, challenge: "" });
    expect(one).toMatchObject({ rpId: "localhost", allowCredentials: [] });
    expect(other.challenge).not.toBe(one.challenge);
  });

  it("answers 429 past the limit of one address", async () => {
    const { requests } = RATE_LIMITS["passkey-challenge"];
    for (let sent = 0; sent < requests; sent++) await visitor.askOptions();

    const refused = await visitor.askOptions();

    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("Retry-After"))).toBeGreaterThan(0);
  });
});
