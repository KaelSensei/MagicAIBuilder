// @vitest-environment node
/**
 * `next.config.ts` names the Sentry project that receives the source maps.
 * Sentry reads a stack trace with the maps of the project the error is in, so
 * maps sent anywhere else leave every frame minified.
 *
 * The test sits here because `src/` may not import a parent folder
 * (`eslint.config.mjs`, `parentRelative`).
 */
import { withSentryConfig } from "@sentry/nextjs";
import { expect, it, vi } from "vitest";
import "../next.config";

// Sentry's build plugin is an external boundary: the real one still runs, and
// the test reads the options it was given.
vi.mock(import("@sentry/nextjs"), async (importOriginal) => {
  const original = await importOriginal();
  return {
    ...original,
    withSentryConfig: vi.fn(original.withSentryConfig),
  };
});

it("sends the source maps to the Sentry project that receives the site's errors", () => {
  const buildOptions = vi.mocked(withSentryConfig).mock.calls[0]?.[1];

  // https://france-oh.sentry.io/issues/?project=4511101907238992 (read 2026-12-27)
  expect(buildOptions).toMatchObject({
    org: "france-oh",
    project: "magic-ai-builder",
  });
});
