// @vitest-environment node
/**
 * No browser calls `/api/health` (I-52 requirement 6.4,
 * docs/product/specs/i52-feedback-loop-players-can-see.md).
 *
 * Each call runs a database query, so only the external uptime monitor calls
 * it, and a page view never costs one. A page that shows the site's state
 * reads the monitor's cached status instead (requirement 6.3).
 *
 * The guard reads raw text and is stricter than the requirement: no file but
 * the route itself names the path, server code included, because text alone
 * does not say which side a shared module runs on. A server module that needs
 * the path one day is added here with its reason.
 */
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shippedSourcesMatching } from "@/test/shipped-sources";

/** The path in a URL or an import, but not a longer name such as `/api/healthy`. */
const HEALTH_PATH = /\bapi\/health(?![\w-])/;

/** The service worker, the one browser script outside `src/`. */
const SERVICE_WORKER = "public/offline-sw.js";

describe("/api/health", () => {
  it("is named by no shipped code in src/ but its own route", () => {
    expect(shippedSourcesMatching(HEALTH_PATH)).toEqual([
      "src/app/api/health/route.ts",
    ]);
  });

  it("is not named by the service worker", () => {
    expect(readFileSync(SERVICE_WORKER, "utf8")).not.toMatch(HEALTH_PATH);
  });
});

describe("the health path check, run against code held here as text", () => {
  it.each([
    ["a fetch", 'await fetch("/api/health");'],
    ["a URL with a query", "fetch(`/api/health?at=${now}`)"],
    ["an absolute URL", "fetch(`${origin}/api/health`)"],
  ])("sees %s", (_form, code) => {
    expect(HEALTH_PATH.test(code)).toBe(true);
  });

  it.each([
    ["the status route that browsers may call", 'fetch("/api/status")'],
    ["a longer name", 'fetch("/api/health-tips")'],
    ["the word alone", 'const label = "health";'],
  ])("leaves %s alone", (_form, code) => {
    expect(HEALTH_PATH.test(code)).toBe(false);
  });
});
