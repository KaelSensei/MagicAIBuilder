/**
 * The cookie that ties a pending sign-in to the browser that made its first
 * step (I-61 requirement 4.4).
 *
 * Identity context, HTTP edge. It wraps Auth.js's handler, because only the
 * answer can set a cookie and only Auth.js's callback knows whether a second
 * step is asked. The wrapper puts a fresh random value on the request of every
 * first step, and gives it to the browser only when the answer leads to the page
 * of the second one. What a browser brings of its own is dropped, so nobody can
 * choose the value for somebody else.
 *
 * @module auth/two-step/pending-cookie
 */
import type { NextRequest } from "next/server";
import { stripLocalePrefix } from "@/lib/auth/public-paths";
import {
  AUTH_CALLBACK_PATH,
  opensSession,
  withCookies,
  type AuthHandler,
} from "@/lib/auth/session-registry/auth-request";
import { newSid } from "@/lib/auth/session-registry/session-token";
import { PENDING_LASTS_MS } from "./pending-sign-in";
import { SECOND_STEP_PROVIDER, TWO_STEP_PATH } from "./second-step-page";

/** The cookie's name. */
export const PENDING_COOKIE = "mab.second-step";

/** The only address that reads it, so no other request carries it. */
const SECOND_STEP_CALLBACK = `${AUTH_CALLBACK_PATH}${SECOND_STEP_PROVIDER}`;
const VALUE = /^[0-9a-f]{32}$/;

/** The token the request carries, or null when it is none of ours. */
export function pendingTokenOf(
  request: Pick<Request, "headers"> | undefined
): string | null {
  for (const pair of (request?.headers.get("cookie") ?? "").split(";")) {
    const [name, value = ""] = pair.trim().split("=");
    if (name === PENDING_COOKIE && VALUE.test(value)) return value;
  }
  return null;
}

function setCookie(value: string, maxAge: number, isSecure: boolean): string {
  const attributes = [
    `${PENDING_COOKIE}=${value}`,
    `Path=${SECOND_STEP_CALLBACK}`,
    `Max-Age=${maxAge}`,
    "HttpOnly",
    "SameSite=Strict",
  ];
  return [...attributes, ...(isSecure ? ["Secure"] : [])].join("; ");
}

/** The address an answer sends the browser to, if it does. */
function destinationOf(response: Response, request: NextRequest): URL | null {
  const location = response.headers.get("location");
  return location === null ? null : new URL(location, request.url);
}

/** Wraps Auth.js's handler. Any path but its callbacks goes through untouched. */
export function withPendingSignIn(handler: AuthHandler): AuthHandler {
  return async (request) => {
    const { pathname } = request.nextUrl;
    if (!pathname.startsWith(AUTH_CALLBACK_PATH)) return handler(request);

    if (pathname === SECOND_STEP_CALLBACK) {
      const response = await handler(request);
      if (opensSession(response)) {
        const isSecure = request.nextUrl.protocol === "https:";
        response.headers.append("set-cookie", setCookie("", 0, isSecure));
      }
      return response;
    }

    const token = newSid();
    const others = request.cookies
      .getAll()
      .filter(({ name }) => name !== PENDING_COOKIE);
    const response = await handler(
      withCookies(request, [...others, { name: PENDING_COOKIE, value: token }])
    );
    const to = destinationOf(response, request);
    if (to && stripLocalePrefix(to.pathname) === TWO_STEP_PATH) {
      response.headers.append(
        "set-cookie",
        setCookie(token, PENDING_LASTS_MS / 1000, to.protocol === "https:")
      );
    }
    return response;
  };
}
