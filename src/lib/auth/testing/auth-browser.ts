/**
 * One browser that signs in through the real `/api/auth` route: its cookies,
 * the CSRF token, and Google's round trip. Tests only.
 *
 * @module auth/testing/auth-browser
 */
import { NextRequest, NextResponse } from "next/server";

/** The site the tests run. */
export const TEST_ORIGIN = "http://localhost:3000";
const SESSION_COOKIE = "authjs.session-token";

/** Auth.js's own route handlers. */
export interface AuthRoute {
  readonly GET: (request: NextRequest) => Promise<Response>;
  readonly POST: (request: NextRequest) => Promise<Response>;
}

/** What a browser needs of the test. */
export interface BrowserSetting {
  readonly route: AuthRoute;
  /** Told the headers before each request: what Next's `headers()` answers. */
  readonly onRequest: (headers: Headers) => void;
  /** Its address. Several browsers without one share a network. */
  readonly ip?: string;
}

/** One browser, and what the site answers it. */
export class AuthBrowser {
  constructor(
    protected readonly setting: BrowserSetting,
    protected readonly cookies = new Map<string, string>()
  ) {}

  get sessionCookie(): string | undefined {
    return this.cookies.get(SESSION_COOKIE);
  }

  forgetSession(): void {
    this.cookies.delete(SESSION_COOKIE);
  }

  /** What each of its requests carries. */
  headers(): Headers {
    const { ip } = this.setting;
    return new Headers({
      cookie: [...this.cookies].map((pair) => pair.join("=")).join("; "),
      host: "localhost:3000",
      "x-forwarded-proto": "http",
      ...(ip && { "x-real-ip": ip }),
      "user-agent": "Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Firefox/140.0",
    });
  }

  protected keep(name: string, value: string): void {
    if (value === "") this.cookies.delete(name);
    else this.cookies.set(name, value);
  }

  /** @returns the site's answer; the browser keeps its cookies */
  async answerTo(
    path: string,
    form?: Record<string, string>
  ): Promise<Response> {
    this.setting.onRequest(this.headers());
    const headers = this.headers();
    if (form) headers.set("content-type", "application/x-www-form-urlencoded");
    const request = new NextRequest(new URL(path, TEST_ORIGIN), {
      method: form ? "POST" : "GET",
      headers,
      body: form && new URLSearchParams(form),
    });
    const { route } = this.setting;
    const response = await (form ? route.POST(request) : route.GET(request));
    for (const header of response.headers.getSetCookie()) {
      const [pair = ""] = header.split(";");
      const separator = pair.indexOf("=");
      this.keep(pair.slice(0, separator), pair.slice(separator + 1));
    }
    return response;
  }

  /** @returns where the site sends the browser */
  async send(
    path: string,
    form?: Record<string, string>
  ): Promise<string | null> {
    return (await this.answerTo(path, form)).headers.get("location");
  }

  /** Sends a form with the CSRF token Auth.js asks for. @returns the answer */
  async submit(path: string, form: Record<string, string>): Promise<Response> {
    const csrf = await this.setting.route.GET(
      new NextRequest(`${TEST_ORIGIN}/api/auth/csrf`, {
        headers: this.headers(),
      })
    );
    const { cookies } = new NextResponse(null, { headers: csrf.headers });
    for (const { name, value } of cookies.getAll()) {
      this.keep(name, encodeURIComponent(value));
    }
    const { csrfToken } = await csrf.json();
    return this.answerTo(path, { ...form, csrfToken });
  }

  /** Submits a form. @returns where the site sends the browser */
  async post(
    path: string,
    form: Record<string, string>
  ): Promise<string | null> {
    return (await this.submit(path, form)).headers.get("location");
  }

  /** Google sends the browser back. @returns where the site then sends it */
  comeBack(page: URL, answer: Record<string, string> = { code: "a-code" }) {
    const state = page.searchParams.get("state");
    const query = new URLSearchParams(state ? { ...answer, state } : answer);
    return this.send(`/api/auth/callback/google?${query}`);
  }

  /** "Continue with Google", as whoever is signed in to Google. */
  async throughGoogle(): Promise<string | null> {
    const page = await this.post("/api/auth/signin/google", {
      callbackUrl: `${TEST_ORIGIN}/decks`,
    });
    return this.comeBack(new URL(page ?? ""));
  }
}
