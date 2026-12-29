/**
 * Where a sign-in comes from, as the registry stores it (I-61 requirement
 * 1.5): the browser and the system, the country the host names, and the
 * browser's cookie turned into a name of the account's own. The user agent is
 * read and dropped, and the IP address is never read.
 *
 * Identity context, server only.
 *
 * @module auth/session-registry/sign-in-place
 */
import "server-only";
import { createHmac } from "node:crypto";
import { summarizeDevice } from "@/lib/bug-report/device-summary";
import { deviceCookieOf } from "./device-cookie";
import type { SignInPlace } from "./session-store";

/**
 * Set by Vercel's edge, which overwrites what a client sends
 * (https://vercel.com/docs/headers/request-headers, read 2026-12-27).
 */
const COUNTRY_HEADER = "x-vercel-ip-country";
const COUNTRY = /^[A-Z]{2}$/;

/** Keeps these HMACs apart from any other use of the same secret. */
const PURPOSE = "session-device:v1";

const NOWHERE: SignInPlace = {
  browser: null,
  os: null,
  country: null,
  deviceId: null,
};

/**
 * @param request - the request that signs in; undefined when there is none
 * @param userId - the account signed in to
 * @param secret - the server's secret; without one, the browser stays unnamed
 */
export function signInPlaceOf(
  request: Request | undefined,
  userId: string,
  secret: string | undefined
): SignInPlace {
  if (request === undefined) return NOWHERE;

  const { browser, os } = summarizeDevice({
    userAgent: request.headers.get("user-agent") ?? "",
    // The server cannot know: an iPad that calls itself a Mac reads as one.
    touchPoints: 0,
    viewportWidth: 0,
  });
  const country = request.headers.get(COUNTRY_HEADER) ?? "";
  const device = deviceCookieOf(request);
  return {
    browser,
    os,
    country: COUNTRY.test(country) ? country : null,
    deviceId: device && secret ? deviceIdFor({ device, userId, secret }) : null,
  };
}

/**
 * The browser's name for one account. Two accounts used in one browser get two
 * names, so the table does not tell that they share it, and nobody can turn a
 * name back into a cookie.
 */
function deviceIdFor({
  device,
  userId,
  secret,
}: {
  readonly device: string;
  readonly userId: string;
  readonly secret: string;
}): string {
  return createHmac("sha256", secret)
    .update(JSON.stringify([PURPOSE, userId, device]))
    .digest("base64url");
}
