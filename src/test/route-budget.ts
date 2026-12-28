/**
 * Spends the rate limit an API route declares, then sends one request more, for the tests of a
 * route's 429 answer.
 *
 * Part of the shared test kit. The limit is the one `ROUTE_LIMITS` declares, so a route whose
 * handler checks another one fails its test. The clock stands still meanwhile: a
 * slow machine cannot slide into the next window.
 *
 * @module test/route-budget
 */
import { expect, vi } from "vitest";
import { limitsOf } from "@/lib/api/route-limit-gaps";
import { ROUTE_LIMITS, type HttpVerb } from "@/lib/api/route-limits";
import { RATE_LIMITS } from "@/lib/rate-limit/limits";

/** The answer to the first request past the limit. */
export interface PastLimitAnswer {
  readonly status: number;
  readonly retryAfter: string | null;
}

/**
 * Sends as many requests as `route` declares, none of which may answer 429, then one more.
 *
 * @param route - the route's folder under `src/app/api`, as `ROUTE_LIMITS` names it
 * @param send - one request from one account no other test of the file uses
 * @param verb - the verb `send` uses, when the route's verbs have different limits
 * @returns the answer to the request past the limit
 * @throws Error when the route does not declare exactly one limit
 */
export async function answerPastTheLimit(
  route: string,
  send: () => Promise<Response>,
  verb?: HttpVerb
): Promise<PastLimitAnswer> {
  const declared = ROUTE_LIMITS[route] ?? {};
  const [name, ...others] = limitsOf(
    verb ? { [verb]: declared[verb] } : declared
  );
  if (!name) throw new Error(`${route} declares no limit`);
  if (others.length > 0) throw new Error(`${route} declares several limits`);

  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    for (let sent = 0; sent < RATE_LIMITS[name].requests; sent += 1) {
      expect((await send()).status).not.toBe(429);
    }
    const refused = await send();
    return {
      status: refused.status,
      retryAfter: refused.headers.get("Retry-After"),
    };
  } finally {
    vi.useRealTimers();
  }
}
