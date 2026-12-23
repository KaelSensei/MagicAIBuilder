/**
 * The Stacks view, loaded on demand (I-71 slice 7): what its place shows while
 * its code is on its way and when it fails to load. The code is a dynamic
 * `import()` the test settles by hand (`controlledImport`).
 */
import { DndContext } from "@dnd-kit/core";
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { aDeckCard } from "@/test/builders/card";
import { renderWithProviders } from "@/test/render";
import { StacksView } from "./StacksView";
import { StacksViewSlot } from "./StacksViewSlot";

const NEGATE = aDeckCard({ id: "negate", name: "Negate", category: "instant" });

/** Renders the slot with code that waits for the test. */
function renderSlot() {
  const { importCode, calls } = controlledImport<typeof StacksView>();
  renderWithProviders(
    <DndContext>
      <StacksViewSlot
        deckId="deck-1"
        cardGroups={[{ key: "instant", cards: [NEGATE] }]}
        violationCardIds={new Set()}
        admissions={new Map()}
        onRemoveCard={vi.fn()}
        picking={{ isOn: false, ids: new Set(), toggle: vi.fn() }}
        code={onDemandPart("StacksView", importCode)}
      />
    </DndContext>
  );
  return calls;
}

const card = () => screen.queryByRole("button", { name: "Actions for Negate" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("StacksViewSlot", () => {
  it("holds the view's place, busy, until its code arrives", async () => {
    const calls = renderSlot();
    expect(document.querySelector("[aria-busy=true]")).toBeInTheDocument();
    expect(card()).toBeNull();

    await act(async () => calls[0].resolve(StacksView));

    expect(card()).toBeInTheDocument();
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("says that the view could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(StacksView));
    expect(card()).toBeInTheDocument();
  });
});
