/**
 * The cookie that recognises a browser an account signed in from (I-61
 * requirement 8.5): a random value, for the server only, that opens nothing.
 *
 * The specification asks for a signed cookie with a row behind it. This one
 * needs neither: the server keeps the value only as an HMAC, so a forged one
 * is a browser it has never seen (ADR 0015).
 *
 * Identity context. Pure functions on headers.
 *
 * @module auth/session-registry/device-cookie
 */

/** The cookie's name. */
export const DEVICE_COOKIE = "mab.device";

/** Thirty days after the last sign-in, as long as its password failures count apart. */
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

const VALUE = /^[0-9a-f]{32}$/;

/** The browser's value, or null when it has none that this site made. */
export function deviceCookieOf(request: Request): string | null {
  for (const pair of (request.headers.get("cookie") ?? "").split(";")) {
    const [name, value = ""] = pair.trim().split("=");
    if (name === DEVICE_COOKIE && VALUE.test(value)) return value;
  }
  return null;
}

/**
 * The `Set-Cookie` that gives the browser its value for thirty more days. Only
 * the API reads it, so no page request carries it.
 */
export function deviceSetCookie(value: string, isSecure: boolean): string {
  const attributes = [
    `${DEVICE_COOKIE}=${value}`,
    "Path=/api",
    `Max-Age=${MAX_AGE_SECONDS}`,
    "HttpOnly",
    "SameSite=Lax",
  ];
  return [...attributes, ...(isSecure ? ["Secure"] : [])].join("; ");
}
