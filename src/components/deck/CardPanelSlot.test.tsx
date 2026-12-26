/**
 * The card panel, loaded on demand (I-71 slice 7): nothing loads until it
 * opens, and its place shows what the load is at. The code is a dynamic
 * `import()` the test settles by hand (`controlledImport`).
 */
import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { onDemandPart } from "@/lib/async/on-demand-part";
import {
  aChunkLoadError,
  controlledImport,
} from "@/lib/async/testing/controlled-import";
import { logger } from "@/lib/logger";
import { useBuilderPanelsPreferencesStore } from "@/lib/ui/builder-panels-preferences";
import { aDeck } from "@/test/builders/deck";
import { renderWithProviders } from "@/test/render";
import { CardPanel } from "./CardPanel";
import { CardPanelSlot } from "./CardPanelSlot";

/** Renders the slot with code that waits for the test. */
function renderSlot() {
  const { importCode, calls } = controlledImport<typeof CardPanel>();
  renderWithProviders(
    <CardPanelSlot
      deck={aDeck()}
      code={onDemandPart("CardPanel", importCode)}
    />
  );
  return calls;
}

const open = () =>
  act(async () =>
    useBuilderPanelsPreferencesStore.setState({ isCardPanelOpen: true })
  );
const place = () => screen.getByRole("region", { name: "Card panel" });

beforeEach(() => {
  useBuilderPanelsPreferencesStore.setState({ isCardPanelOpen: false });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("CardPanelSlot", () => {
  it("loads the panel the first time it opens, and holds its place until then", async () => {
    const calls = renderSlot();
    expect(calls).toHaveLength(0);

    await open();
    expect(calls).toHaveLength(1);
    expect(place().querySelector("[aria-busy=true]")).toBeInTheDocument();

    await act(async () => calls[0].resolve(CardPanel));
    expect(place()).toHaveTextContent(/^Point at a card/);
  });

  it("says in its place that it could not load, and Try again loads it", async () => {
    vi.spyOn(logger, "error").mockImplementation(() => undefined);
    const calls = renderSlot();
    await open();

    await act(async () => calls[0].reject(aChunkLoadError()));
    expect(within(place()).getByRole("alert")).toHaveTextContent(
      /^This could not load/
    );

    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    await act(async () => calls[1].resolve(CardPanel));
    expect(place()).toHaveTextContent(/^Point at a card/);
  });
});
