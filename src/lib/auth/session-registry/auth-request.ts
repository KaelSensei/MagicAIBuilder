/**
 * What happens around Auth.js's own handling of `/api/auth/callback/*`, the
 * requests that open a session.
 *
 * Identity context, HTTP edge.
 *
 * - **A session that has ended is taken off the request.** Auth.js checks only
 *   the token's signature, and what an answer from Google may do depends on the
 *   session the browser holds (`google-link/link-google.ts`): a copied cookie
 *   must count for nothing once its session was ended.
 * - **The browser gets its device cookie** with the session it opens
 *   (`device-cookie.ts`), and the request carries it already, so that the
 *   sign-in can be filed under it.
 *
 * @module auth/session-registry/auth-request
 */
import { NextRequest } from "next/server";
import { isSessionCookie, SECURE_PREFIX } from "@/lib/auth/session-cookies";
import {
  DEVICE_COOKIE,
  deviceCookieOf,
  deviceSetCookie,
} from "./device-cookie";
import { newSid } from "./session-token";

/** Auth.js's handler of one verb. */
export type AuthHandler = (request: NextRequest) => Promise<Response>;

/** The addresses that open a session, one for each provider. */
export const AUTH_CALLBACK_PATH = "/api/auth/callback/";

/**
 * Wraps Auth.js's handler.
 *
 * @param isSessionLive - whether the request's session still stands; one that
 *   cannot be checked is treated as ended, for this request only
 */
export function withSessionRegistry(
  handler: AuthHandler,
  isSessionLive: () => Promise<boolean>
): AuthHandler {
  return async (request) => {
    if (!request.nextUrl.pathname.startsWith(AUTH_CALLBACK_PATH)) {
      return handler(request);
    }

    const device = deviceCookieOf(request) ?? newSid();
    const cookies = request.cookies.getAll();
    const mayHoldSession = cookies.some(({ name }) => isSessionCookie(name));
    const keepsSession =
      !mayHoldSession || (await isSessionLive().catch(() => false));
    const response = await handler(
      withCookies(request, [
        ...cookies.filter(
          ({ name }) =>
            name !== DEVICE_COOKIE && (keepsSession || !isSessionCookie(name))
        ),
        { name: DEVICE_COOKIE, value: device },
      ])
    );

    const opened = openedSessionCookie(response);
    if (opened !== undefined) {
      const isSecure = opened.startsWith(SECURE_PREFIX);
      response.headers.append("set-cookie", deviceSetCookie(device, isSecure));
    }
    return response;
  };
}

/** The same request with these cookies only. */
export function withCookies(
  request: NextRequest,
  cookies: readonly { readonly name: string; readonly value: string }[]
): NextRequest {
  const headers = new Headers(request.headers);
  headers.set(
    "cookie",
    cookies
      .map(({ name, value }) => `${name}=${encodeURIComponent(value)}`)
      .join("; ")
  );
  // Next.js hands a route a proxy, which `new NextRequest(request)` cannot read:
  // the copy is made from its parts, as Auth.js makes its own.
  return new NextRequest(request.url, {
    method: request.method,
    headers,
    body: request.body,
    signal: request.signal,
    duplex: "half",
  });
}

/** Whether an answer of Auth.js opens a session. */
export function opensSession(response: Response): boolean {
  return openedSessionCookie(response) !== undefined;
}

/** The session cookie the answer sets, if it opens a session. */
function openedSessionCookie(response: Response): string | undefined {
  return response.headers.getSetCookie().find((header) => {
    const [pair = ""] = header.split(";");
    const separator = pair.indexOf("=");
    return (
      isSessionCookie(pair.slice(0, separator)) &&
      pair.slice(separator + 1) !== ""
    );
  });
}
