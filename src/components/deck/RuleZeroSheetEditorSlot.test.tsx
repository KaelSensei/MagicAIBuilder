/**
 * The Rule 0 sheet's form, loaded on demand (I-71 slice 7): its place while its code is on its way,
 * and the failure with Try again. The code is a dynamic `import()` the test settles by hand
 * (`controlledImport`).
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
import type { RuleZeroSheetDraft } from "@/lib/rule-zero/sheet";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { RuleZeroSheetEditor } from "./RuleZeroSheetEditor";
import { RuleZeroSheetEditorSlot } from "./RuleZeroSheetEditorSlot";

const DRAFT: RuleZeroSheetDraft = {
  speed: "core",
  winConditions: [],
  combos: { present: false, note: "" },
  extraTurns: { present: false, note: "" },
  resourceDenial: { present: false, note: "" },
  proxyCount: 0,
  houseRules: "",
};

/** Renders the slot with code that waits for the test. */
function renderSlot() {
  const { importCode, calls } = controlledImport<typeof RuleZeroSheetEditor>();
  renderWithProviders(
    <RuleZeroSheetEditorSlot
      initial={DRAFT}
      deck={aDeck()}
      empty
      saving={false}
      problem={null}
      saved={false}
      onSave={() => undefined}
      code={onDemandPart("RuleZeroSheetEditor", importCode)}
    />
  );
  return calls;
}

const saveButton = () => screen.queryByRole("button", { name: "Save sheet" });

afterEach(() => {
  vi.restoreAllMocks();
});

describe("RuleZeroSheetEditorSlot", () => {
  it("holds the form's place, busy, until its code arrives", async () => {
    const calls = renderSlot();
    expect(document.querySelector("[aria-busy=true]")).toBeInTheDocument();
    expect(saveButton()).toBeNull();

    await act(async () => calls[0].resolve(RuleZeroSheetEditor));

    expect(saveButton()).toBeInTheDocument();
    expect(document.querySelector("[aria-busy=true]")).toBeNull();
  });

  it("says that the form could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(screen.getByRole("alert")).toHaveTextContent(/^This could not load/);

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(RuleZeroSheetEditor));
    expect(saveButton()).toBeInTheDocument();
  });
});
