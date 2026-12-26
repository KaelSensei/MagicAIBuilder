/**
 * The recorder behind Sentry's error replays, about 38 kB compressed. The only
 * module that names it: `instrumentation-client` loads this one on demand, so
 * the recorder stays out of every page's first load (I-71 slice 7).
 *
 * @module lib/telemetry/error-replay
 */
import { replayIntegration } from "@sentry/nextjs";
import { scrubReplayRecordingEvent } from "./sentry-url-scrubbing";

/**
 * What an error replay hides from Sentry.
 *
 * `@sentry/replay` 10.78.0 already defaults all three to `true`; I-39
 * requirement 9.1 asks for them to be set explicitly, so that a changed SDK
 * default cannot start sending the text, typing or images a player sees.
 */
const ERROR_REPLAY_PRIVACY = {
  maskAllText: true,
  maskAllInputs: true,
  blockAllMedia: true,
} as const;

/**
 * Session Replay with page text, inputs and media hidden and its URLs
 * scrubbed. Which sessions it records is `Sentry.init`'s to say.
 */
export function errorReplay(): ReturnType<typeof replayIntegration> {
  return replayIntegration({
    ...ERROR_REPLAY_PRIVACY,
    beforeAddRecordingEvent: scrubReplayRecordingEvent,
  });
}
