/** What the form learns from each answer; MSW stands at the network. */
import { http, HttpResponse } from "msw";
import { describe, expect, it } from "vitest";
import { setupMsw } from "@/test/msw";
import { sendBugReport } from "./send-bug-report";
import { aBugReport } from "./testing/a-bug-report";

const server = setupMsw();

const ENDPOINT = "*/api/bug-reports";

describe("sending a problem report", () => {
  it.each([
    [201, {}, { kind: "received" }],
    [200, {}, { kind: "received" }],
    [400, {}, { kind: "failed" }],
    [422, {}, { kind: "deck-unavailable" }],
    [429, { "Retry-After": "61" }, { kind: "too-many", retryAfterMinutes: 2 }],
    [429, { "Retry-After": "0" }, { kind: "too-many", retryAfterMinutes: 1 }],
    [429, {}, { kind: "too-many", retryAfterMinutes: 1 }],
    [
      429,
      { "Retry-After": "soon" },
      { kind: "too-many", retryAfterMinutes: 1 },
    ],
    [500, {}, { kind: "failed" }],
  ] as const)("reads %i with %o as %o", async (status, headers, outcome) => {
    server.use(
      http.post(ENDPOINT, () => HttpResponse.json({}, { status, headers }))
    );

    expect(await sendBugReport(aBugReport())).toEqual(outcome);
  });

  it("says it failed when there is no network", async () => {
    server.use(http.post(ENDPOINT, () => HttpResponse.error()));

    expect(await sendBugReport(aBugReport())).toEqual({ kind: "failed" });
  });
});
