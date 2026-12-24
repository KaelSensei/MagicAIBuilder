/**
 * The format switch preview, loaded on demand (I-71 slice 7), as the format picker shows it: its
 * place while its code is on its way, the failure with Try again, and no switch without it. The
 * code is a dynamic `import()` the test settles by hand (`controlledImport`).
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { FormatSwitchPreview } from "./FormatSwitchPreview";
import { FormatSwitchPreviewSlot } from "./FormatSwitchPreviewSlot";

/** Renders the slot with code that waits for the test. */
function renderSlot() {
  const { importCode, calls } = controlledImport<typeof FormatSwitchPreview>();
  renderWithProviders(
    <FormatSwitchPreviewSlot
      deck={aDeck({ format: "commander" })}
      target="duel"
      onConfirm={() => undefined}
      onCancel={() => undefined}
      code={onDemandPart("FormatSwitchPreview", importCode)}
    />
  );
  return calls;
}

const preview = () =>
  screen.queryByRole("region", { name: "Switch to Duel Commander?" });

beforeEach(() => {
  vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
    Response.json({ object: "error" }, { status: 404 })
  );
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("FormatSwitchPreviewSlot", () => {
  it("offers no switch until the preview is there to say what breaks", async () => {
    const calls = renderSlot();
    expect(document.querySelector("[aria-busy=true]")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();

    await act(async () => calls[0].resolve(FormatSwitchPreview));

    expect(preview()).toBeInTheDocument();
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("says that the preview could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(FormatSwitchPreview));
    expect(preview()).toBeInTheDocument();
  });
});
