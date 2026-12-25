import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type * as SentryNext from "@sentry/nextjs";

const init = vi.fn<typeof SentryNext.init>();
const replayIntegration = vi.fn<typeof SentryNext.replayIntegration>();
const addIntegration = vi.fn<typeof SentryNext.addIntegration>();
const addEventProcessor = vi.fn<typeof SentryNext.addEventProcessor>();

// Sentry's browser SDK is an external boundary: the test reads what the client
// entry point hands to it instead of starting a real SDK in jsdom.
vi.mock(import("@sentry/nextjs"), () => ({
  init: (...args) => init(...args),
  replayIntegration: (...args) => replayIntegration(...args),
  addIntegration: (...args) => addIntegration(...args),
  addEventProcessor: (...args) => addEventProcessor(...args),
  captureRouterTransitionStart: () => undefined,
}));

/** Loads the client entry point afresh, as each page load does. */
async function loadClientInstrumentation(): Promise<void> {
  vi.resetModules();
  init.mockClear();
  replayIntegration.mockClear();
  addIntegration.mockClear();
  addEventProcessor.mockClear();
  await import("./instrumentation-client");
}

/** Past the longest wait for an idle moment, in ms (`lib/async/when-idle`). */
const IDLE_BY_THEN = 2000;

/** Loads the client entry point and leaves the page idle until replays are on. */
async function loadUntilReplayIsOn(): Promise<void> {
  await loadClientInstrumentation();
  await vi.advanceTimersByTimeAsync(IDLE_BY_THEN);
  await vi.waitFor(() => expect(addIntegration).toHaveBeenCalledTimes(1));
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

const SHARE_URL = "https://magicaibuilder.app/share/abc123?x=1";
const SCRUBBED_SHARE_URL = "https://magicaibuilder.app/share/[token]";

describe("client URL scrubbing", () => {
  it("an error on a share page reaches Sentry without its token or query string", async () => {
    await loadClientInstrumentation();
    const options = init.mock.calls[0]?.[0];

    const sent = await options?.beforeSend?.(
      { type: undefined, request: { url: SHARE_URL } },
      {}
    );

    expect(sent?.request?.url).toBe(SCRUBBED_SHARE_URL);
  });

  it("a navigation recorded in an error replay loses the token", async () => {
    await loadUntilReplayIsOn();
    const options = replayIntegration.mock.calls[0]?.[0];

    const recorded = options?.beforeAddRecordingEvent?.({
      type: 5,
      timestamp: 0,
      data: {
        tag: "performanceSpan",
        payload: {
          op: "navigation.push",
          description: SHARE_URL,
          startTimestamp: 0,
          endTimestamp: 0,
        },
      },
    });

    expect(recorded?.data.payload).toMatchObject({
      description: SCRUBBED_SHARE_URL,
    });
  });

  it("the page list of an error replay loses the token", async () => {
    await loadClientInstrumentation();
    const processor = addEventProcessor.mock.calls[0]?.[0];
    const replayEvent: SentryNext.Event = { type: "replay_event" };
    const replay = { ...replayEvent, urls: [SHARE_URL] };

    const sent = await processor?.(replay, {});

    expect(sent).toMatchObject({ urls: [SCRUBBED_SHARE_URL] });
  });
});

describe("client Session Replay", () => {
  it("starts reporting errors at once, and records only once the page is idle", async () => {
    await loadClientInstrumentation();

    expect(init).toHaveBeenCalledTimes(1);
    expect(replayIntegration).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(IDLE_BY_THEN);
    await vi.waitFor(() => expect(addIntegration).toHaveBeenCalledTimes(1));
    expect(replayIntegration).toHaveBeenCalledTimes(1);
  });

  it("leaves the network to a page that is still loading", async () => {
    vi.spyOn(document, "readyState", "get").mockReturnValue("interactive");
    await loadClientInstrumentation();
    await vi.advanceTimersByTimeAsync(IDLE_BY_THEN);

    expect(replayIntegration).not.toHaveBeenCalled();

    window.dispatchEvent(new Event("load"));
    await vi.advanceTimersByTimeAsync(IDLE_BY_THEN);
    await vi.waitFor(() => expect(addIntegration).toHaveBeenCalledTimes(1));
  });

  it("never records a visitor's session at random", async () => {
    await loadUntilReplayIsOn();

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ replaysSessionSampleRate: 0 })
    );
  });

  it("still replays every session in which an error occurs", async () => {
    await loadUntilReplayIsOn();

    expect(init).toHaveBeenCalledWith(
      expect.objectContaining({ replaysOnErrorSampleRate: 1 })
    );
  });

  it("masks all page text in an error replay, explicitly", async () => {
    await loadUntilReplayIsOn();

    expect(replayIntegration).toHaveBeenCalledWith(
      expect.objectContaining({ maskAllText: true })
    );
  });

  it("masks what the player types in an error replay, explicitly", async () => {
    await loadUntilReplayIsOn();

    expect(replayIntegration).toHaveBeenCalledWith(
      expect.objectContaining({ maskAllInputs: true })
    );
  });

  it("blocks images and other media in an error replay, explicitly", async () => {
    await loadUntilReplayIsOn();

    expect(replayIntegration).toHaveBeenCalledWith(
      expect.objectContaining({ blockAllMedia: true })
    );
  });
});
