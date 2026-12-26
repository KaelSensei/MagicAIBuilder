/**
 * A panel of the Stats column whose code loads on demand (I-71 slice 7): what
 * holds its place until the code lands, and when it fails. The code is a
 * dynamic `import()` the test settles by hand (`controlledImport`).
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { renderWithProviders } from "@/test/render";
import { OnDemandPanel } from "./OnDemandPanel";

function Odds({ chance }: { readonly chance: string }) {
  return <p>{chance}</p>;
}

/** Renders the panel, with code that waits for the test. */
function renderPanel() {
  const code = controlledImport<typeof Odds>();
  renderWithProviders(
    <OnDemandPanel
      code={onDemandPart("Odds", code.importCode)}
      view={{ chance: "58%" }}
      standIn={{
        title: "Draw Odds",
        heading: "h3",
        frameClass: "p-4",
        titleClass: "text-xs",
        heightClass: "min-h-[300px]",
      }}
    />
  );
  return code.calls;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("OnDemandPanel", () => {
  it("holds the panel's place under its title until its code arrives, then shows the panel", async () => {
    const calls = renderPanel();

    const standIn = screen.getByRole("region", { name: "Draw Odds" });
    expect(standIn).toHaveAttribute("aria-busy", "true");
    expect(standIn).toHaveClass("min-h-[300px]");

    await act(async () => calls[0].resolve(Odds));

    expect(screen.getByText("58%")).toBeInTheDocument();
    expect(standIn).not.toBeInTheDocument();
  });

  it("says in the panel's place that it could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const calls = renderPanel();

    await act(async () => calls[0].reject(aChunkLoadError()));

    const place = screen.getByRole("region", { name: "Draw Odds" });
    expect(place).not.toHaveAttribute("aria-busy");
    expect(within(place).getByRole("alert")).toHaveTextContent(
      "This could not load."
    );
    await user.click(within(place).getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(Odds));

    expect(screen.getByText("58%")).toBeInTheDocument();
  });
});
