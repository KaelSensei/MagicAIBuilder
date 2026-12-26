/**
 * Sentry's session recorder stays out of the first load of every page (I-71
 * slice 7, docs/product/specs/i71-speed-uptime-and-recovery.md 2.1 and 2.2).
 * Next.js puts `instrumentation-client` in the scripts each page loads first,
 * so what it reaches through a static import weighs on all of them.
 */
import { expect, it } from "vitest";
import { dynamicTargetsOf, staticGraphOf } from "@/test/first-load-graph";

const RECORDER = "src/lib/telemetry/error-replay.ts";

it("loads the session recorder on demand, never with the page", () => {
  const firstLoad = staticGraphOf("src/instrumentation-client.ts");
  const creators = [...firstLoad].flatMap(([file, source]) =>
    source.includes("replayIntegration(") ? [file] : []
  );

  expect(creators).toEqual([]);
  expect([...dynamicTargetsOf(firstLoad)]).toContain(RECORDER);
});
