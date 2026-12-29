/**
 * The meta panel while the code of its content is on its way, and when it does not arrive (I-71
 * slice 7). The code is a dynamic `import()` the test lands or fails by hand (`controlledImport`);
 * the content it lands is the real one, shown for a deck without a commander, so that it asks the
 * meta API for nothing. What the panel shows once its code is there is in
 * `MetaPanel.characterization.test.tsx`.
 */
import { act, cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { renderWithIntl } from "@/test/render-with-intl";
import { MetaPanel } from "./MetaPanel";
import { MetaPanelContent } from "./MetaPanelContent";

const CONTENT = "Select a commander to see meta data";

/** The panel of a deck without a commander, with code that waits for the test. */
function renderPanel() {
  const code = controlledImport<typeof MetaPanelContent>();
  renderWithIntl(
    <MetaPanel
      commanderName={null}
      deckCardNames={new Set()}
      onAddCard={() => undefined}
      code={onDemandPart("MetaPanelContent", code.importCode)}
    />
  );
  return {
    calls: code.calls,
    header: screen.getByRole("button", { name: "Meta Analysis" }),
    user: userEvent.setup(),
  };
}

/** Stands in for the browser's idle callback; returns a way to report an idle moment. */
function stubIdleCallback(): () => void {
  const waiting: IdleRequestCallback[] = [];
  vi.stubGlobal("requestIdleCallback", (callback: IdleRequestCallback) =>
    waiting.push(callback)
  );
  vi.stubGlobal("cancelIdleCallback", () => undefined);
  const deadline: IdleDeadline = { didTimeout: false, timeRemaining: () => 50 };
  return () => {
    for (const callback of waiting.splice(0)) callback(deadline);
  };
}

afterEach(() => {
  // Unmount first: the warm-up's cleanup cancels through the idle-callback stub.
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("MetaPanel, its content loaded on demand", () => {
  it("says it is loading after a press made before its code has arrived, then shows the content, focus still on the header", async () => {
    const { calls, header, user } = renderPanel();
    await user.click(header);
    expect(screen.getByRole("status")).toHaveTextContent("Loading…");

    await act(async () => calls[0].resolve(MetaPanelContent));

    expect(screen.getByText(CONTENT)).toBeInTheDocument();
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(header).toHaveFocus();
  });

  it("says in the panel that its content could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { calls, header, user } = renderPanel();
    await user.click(header);

    await act(async () => calls[0].reject(aChunkLoadError()));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "This could not load. Check your connection and try again, or reload the page."
    );
    await user.click(screen.getByRole("button", { name: "Try again" }));
    // The button leaves with the failure it answers.
    expect(header).toHaveFocus();
    await act(async () => calls[1].resolve(MetaPanelContent));

    expect(screen.getByText(CONTENT)).toBeInTheDocument();
  });

  it("loads its code once the browser is idle, before any press, and stays closed", async () => {
    const reportIdle = stubIdleCallback();
    const { calls, header, user } = renderPanel();
    expect(calls).toHaveLength(0);

    act(reportIdle);
    expect(calls).toHaveLength(1);
    await act(async () => calls[0].resolve(MetaPanelContent));
    expect(screen.queryByText(CONTENT)).not.toBeInTheDocument();
    await user.click(header);

    expect(screen.getByText(CONTENT)).toBeInTheDocument();
  });

  it("stays closed when the visitor closes it before its code arrives", async () => {
    const { calls, header, user } = renderPanel();
    await user.click(header);
    await user.click(header);

    await act(async () => calls[0].resolve(MetaPanelContent));

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(screen.queryByText(CONTENT)).not.toBeInTheDocument();
  });
});
