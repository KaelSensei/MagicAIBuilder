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
import {
  buildManaBaseCheck,
  type ManaBaseCheck,
} from "@/lib/deck/mana-base-check";
import { computeDeckStats } from "@/lib/deck/stats";
import type { Deck } from "@/lib/deck/types";
import { logger } from "@/lib/logger";
import { renderWithProviders } from "@/test/render";
import { ManaBaseCheckPanel } from "./ManaBaseCheckPanel";
import { ManaBaseCheckPanelSlot } from "./ManaBaseCheckPanelSlot";
import { MANA_BASE_CHECK_MIN_HEIGHT } from "./mana-base-check-layout";

/** The check the builder computes for a deck, its average read as the builder reads it. */
function checkOf(deck: Deck): ManaBaseCheck {
  return buildManaBaseCheck({
    deck,
    averageManaValue: computeDeckStats(deck).avgCmc,
  });
}

/** Renders the slot for a check (the fixture Commander deck's by default), with code that waits for the test. */
function renderSlot(check: ManaBaseCheck = checkOf(aManaBaseDeck())) {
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
  it("holds the loaded panel's height under the check's title until its code arrives, then shows the panel there", async () => {
    const calls = renderSlot();

    const standIn = screen.getByRole("region", { name: "Mana base check" });
    expect(standIn).toHaveAttribute("aria-busy", "true");
    // The heights measured with Sources per colour, on a phone, from 768 px and from `lg`
    // (`mana-base-check-layout.ts`); jsdom has no layout, so the classes are what it can see.
    expect(standIn).toHaveClass(
      "min-h-[1357px]",
      "md:min-h-[891px]",
      "lg:min-h-[1881px]"
    );
    await act(async () => calls[0].resolve(ManaBaseCheckPanel));

    const panel = screen.getByRole("region", { name: "Mana base check" });
    expect(panel).not.toHaveAttribute("aria-busy");
    expect(within(panel).getByText("34.38")).toBeInTheDocument();
  });

  it("holds a single line for a deck outside Commander, which the check gives one line", () => {
    renderSlot(checkOf(aManaBaseDeck({ format: "modern" })));

    const standIn = screen.getByRole("region", { name: "Mana base check" });
    expect(standIn).toHaveAttribute("aria-busy", "true");
    expect(standIn).not.toHaveClass(...MANA_BASE_CHECK_MIN_HEIGHT.split(" "));
  });

  it("says in the check's place that it could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const user = userEvent.setup();
    const calls = renderSlot();

    await act(async () => calls[0].reject(aChunkLoadError()));

    const section = screen.getByRole("region", { name: "Mana base check" });
    expect(within(section).getByRole("alert")).toHaveTextContent(
      "This could not load. Check your connection and try again, or reload the page."
    );
    await user.click(
      within(section).getByRole("button", { name: "Try again" })
    );
    await act(async () => calls[1].resolve(ManaBaseCheckPanel));

    expect(screen.getByText("34.38")).toBeInTheDocument();
  });
});
