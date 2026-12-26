/**
 * Client-side Sentry initialisation.
 *
 * Replaces the deprecated root `sentry.client.config.ts`: Next.js 15 loads this
 * file automatically, which also lets Sentry instrument client-side navigation.
 *
 * Session Replay records only sessions in which an error occurs, with page
 * text, form inputs and media hidden (I-39 requirement 9.1). Every URL an
 * event, a breadcrumb or a replay carries is scrubbed of share tokens,
 * usernames and query strings before it is sent (I-39 requirement 9.3), except
 * the page URL in rrweb's own meta event, which Session Replay exposes to no
 * hook (see `scrubReplayRecordingEvent`).
 *
 * The recorder weighs more than any other script of the first load, so it
 * arrives once the page has loaded and is idle (I-71 slice 7). An error before
 * that is reported like any other, without a replay.
 *
 * @module instrumentation-client
 */

import * as Sentry from "@sentry/nextjs";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { whenPageIsIdle } from "@/lib/async/when-idle";
import {
  SENTRY_URL_SCRUBBING,
  scrubReplayEvent,
} from "@/lib/telemetry/sentry-url-scrubbing";

/**
 * Share of ordinary sessions Session Replay records at random: none.
 *
 * Recording a visitor who hit no error is navigation tracking, not error
 * diagnosis (I-39 requirement 9.1). Whether even error replays need consent is
 * open legal question L-13 (`docs/product/legal-questions.md`).
 */
const RANDOM_SESSION_REPLAY_RATE = 0;

/** The session recorder's code, in a chunk of its own. */
const errorReplayCode = onDemandPart("ErrorReplay", () =>
  import("@/lib/telemetry/error-replay").then((module) => module.errorReplay)
);

/** Loads the recorder and hands it to Sentry; a failed load is reported and leaves replays off. */
async function startErrorReplay(): Promise<void> {
  await errorReplayCode.load();
  const code = errorReplayCode.state();
  if (code.status === "ready") Sentry.addIntegration(code.value());
}

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 0.1,
  replaysSessionSampleRate: RANDOM_SESSION_REPLAY_RATE,
  replaysOnErrorSampleRate: 1.0,
  ...SENTRY_URL_SCRUBBING,
});

// The replay's own event, with the list of pages it visited, reaches neither
// `beforeSend` nor `beforeSendTransaction`; event processors do see it.
Sentry.addEventProcessor(scrubReplayEvent);

whenPageIsIdle(() => void startErrorReplay());

/** Reports App Router client-side navigations as Sentry transactions. */
export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
