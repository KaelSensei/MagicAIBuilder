/**
 * The Stats panel's Mana base check, loaded on demand (I-71 slice 7): what
 * stands in its place while its code loads, and when that code fails to load.
 * The code is a dynamic `import()` the test lands or fails by hand
 * (`controlledImport`); the panel it lands is the real one.
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { aManaBaseDeck } from "@/lib/deck/fixtures/mana-base-deck";
import { buildManaBaseCheck } from "@/lib/deck/mana-base-check";
import { computeDeckStats } from "@/lib/deck/stats";
import { logger } from "@/lib/logger";
import { renderWithProviders } from "@/test/render";
import { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";
import { ManaBaseCheckPanelSlot } from "./ManaBaseCheckPanelSlot";

/** Renders the slot for the fixture Commander deck, with code that waits for the test. */
function renderSlot() {
  const deck = aManaBaseDeck();
  const check = buildManaBaseCheck({
    deck,
    averageManaValue: computeDeckStats(deck).avgCmc,
  });
  const code = controlledImport<typeof ManaBaseCheckPanel>();
  renderWithProviders(
    <ManaBaseCheckPanelSlot
      check={check}
      code={onDemandPart("ManaBaseCheckPanel", code.importCode)}
    />
  );
  return code.calls;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("ManaBaseCheckPanelSlot", () => {
  it("says in the check's place that it could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));

    const section = screen.getByRole("region", { name: "Mana base check" });
    expect(within(section).getByRole("alert")).toHaveTextContent(
      "This could not load. Check your connection, then try again."
    );
    await user.click(
      within(section).getByRole("button", { name: "Try again" })
    );
    await act(async () => calls[1].resolve(ManaBaseCheckPanel));

    expect(screen.getByText("34.38")).toBeInTheDocument();
  });
});
