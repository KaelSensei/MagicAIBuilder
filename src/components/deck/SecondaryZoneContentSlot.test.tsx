/**
 * The sideboard and considering lists, loaded on demand (I-71 slice 7): what
 * the zone shows while its code is on its way, when it fails to load, and what
 * a zone keeps when the player opens the other one. The code is a dynamic
 * `import()` the test settles by hand (`controlledImport`).
 */
import { DndContext } from "@dnd-kit/core";
import { act, cleanup, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import type { DeckZone } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { SecondaryZoneContent } from "./SecondaryZoneContent";
import { SecondaryZoneContentSlot } from "./SecondaryZoneContentSlot";

const NEGATE = aDeckCard({ id: "negate", name: "Negate", zone: "sideboard" });

/** Renders the slot on a zone, with code that waits for the test. */
function renderSlot(firstZone: DeckZone) {
  const { importCode, calls } = controlledImport<typeof SecondaryZoneContent>();
  const code = onDemandPart("SecondaryZoneContent", importCode);
  const slotOn = (zone: DeckZone) => (
    <DndContext>
      <SecondaryZoneContentSlot
        zone={zone}
        format="commander"
        cards={[NEGATE]}
        viewMode="list"
        gridCols={4}
        onRemoveCard={vi.fn()}
        moveCardToZone={vi.fn()}
        code={code}
      />
    </DndContext>
  );
  const { rerender } = renderWithProviders(slotOn(firstZone));
  return { calls, open: (zone: DeckZone) => rerender(slotOn(zone)) };
}

const row = () => screen.queryByRole("button", { name: "Select Negate" });

afterEach(() => {
  // Unmount first: the warm-up's cleanup cancels through the idle-callback stub.
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("SecondaryZoneContentSlot", () => {
  it("loads the lists while the page is idle, so the first press on a tab finds them there", async () => {
    vi.stubGlobal("requestIdleCallback", (task: () => void) => {
      task();
      return 1;
    });
    vi.stubGlobal("cancelIdleCallback", vi.fn());
    const { calls, open } = renderSlot("main");
    expect(calls).toHaveLength(1);
    await act(async () => calls[0].resolve(SecondaryZoneContent));
    expect(row()).toBeNull();

    open("sideboard");

    expect(row()).toBeInTheDocument();
  });

  it("holds the zone's place, busy, until its code arrives", async () => {
    const { calls } = renderSlot("sideboard");

    const standIn = document.querySelector("[aria-busy=true]");
    expect(standIn).toHaveClass("min-h-24");
    await act(async () => calls[0].resolve(SecondaryZoneContent));

    expect(row()).toBeInTheDocument();
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("says that the zone could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const { calls } = renderSlot("sideboard");

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(SecondaryZoneContent));
    expect(row()).toBeInTheDocument();
  });

  it("starts each zone with no card ticked", async () => {
    const { calls, open } = renderSlot("sideboard");
    await act(async () => calls[0].resolve(SecondaryZoneContent));
    await userEvent.click(
      screen.getByRole("button", { name: "Select Negate" })
    );
    expect(row()).toHaveAttribute("aria-pressed", "true");

    open("maybeboard");

    expect(row()).toHaveAttribute("aria-pressed", "false");
  });
});
