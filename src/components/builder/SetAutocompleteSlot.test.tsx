/**
 * The By Set search field, loaded on demand (I-71 slice 7): its place while its code is on its way,
 * and the failure with Try again. The code is a dynamic `import()` the test settles by hand
 * (`controlledImport`).
 */
import { act, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SetAutocomplete } from "@/components/search/SetAutocomplete";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { renderWithProviders } from "@/test/render";
import { SetAutocompleteSlot } from "./SetAutocompleteSlot";

/** Renders the slot with code that waits for the test. */
function renderSlot() {
  const { importCode, calls } = controlledImport<typeof SetAutocomplete>();
  renderWithProviders(
    <SetAutocompleteSlot
      value=""
      onChange={() => undefined}
      onClear={() => undefined}
      code={onDemandPart("SetAutocomplete", importCode)}
    />
  );
  return calls;
}

const field = () => screen.queryByRole("textbox", { name: "Search sets" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SetAutocompleteSlot", () => {
  it("holds the field's place, busy, until its code arrives", async () => {
    const calls = renderSlot();
    expect(document.querySelector("[aria-busy=true]")).toBeInTheDocument();
    expect(field()).toBeNull();

    await act(async () => calls[0].resolve(SetAutocomplete));

    expect(field()).toBeInTheDocument();
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("says that the field could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(SetAutocomplete));
    expect(field()).toBeInTheDocument();
  });
});
