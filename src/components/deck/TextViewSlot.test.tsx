/**
 * The Text view, loaded on demand (I-71 slice 7): what its place shows while its
 * code is on its way and when it fails to load. The code is a dynamic `import()`
 * the test settles by hand (`controlledImport`).
 */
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
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { TextView } from "./TextView";
import { TextViewSlot } from "./TextViewSlot";

const NEGATE = aDeckCard({ id: "negate", name: "Negate", category: "instant" });

/** Renders the slot with code that waits for the test. */
function renderSlot() {
  const { importCode, calls } = controlledImport<typeof TextView>();
  renderWithProviders(
    <TextViewSlot
      deck={aDeck({ cards: [NEGATE] })}
      cardGroups={[{ key: "instant", cards: [NEGATE] }]}
      code={onDemandPart("TextView", importCode)}
    />
  );
  return calls;
}

const view = () => screen.queryByRole("region", { name: "Text view" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("TextViewSlot", () => {
  it("holds the view's place, busy, until its code arrives", async () => {
    const calls = renderSlot();
    expect(document.querySelector("[aria-busy=true]")).toBeInTheDocument();
    expect(view()).toBeNull();

    await act(async () => calls[0].resolve(TextView));

    expect(view()).toHaveTextContent("Negate");
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("says that the view could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(TextView));
    expect(view()).toHaveTextContent("Negate");
  });
});
