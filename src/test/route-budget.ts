/**
 * Spends the rate limit an API route declares, then sends one request more, for the tests of a
 * route's 429 answer.
 *
 * Part of the shared test kit. The count is read from `ROUTE_LIMITS`, so a route whose handler
 * passes other numbers than its declaration fails its test. The clock stands still meanwhile: a
 * slow machine cannot slide into the next window.
 *
 * @module test/route-budget
 */
import { expect, vi } from "vitest";
import { ROUTE_LIMITS } from "@/lib/api/route-limits";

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
 * @returns the answer to the request past the limit
 * @throws Error when the route declares no limit
 */
export async function answerPastTheLimit(
  route: string,
  send: () => Promise<Response>
): Promise<PastLimitAnswer> {
  const limit = ROUTE_LIMITS.find((entry) => entry.route === route)?.limit;
  if (limit?.kind !== "limited") throw new Error(`${route} declares no limit`);

  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    for (let sent = 0; sent < limit.requests; sent += 1) {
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
