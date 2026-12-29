/**
 * What the meta-shifts section says about a movement that is only a bound:
 * why the figure reads "≥" or "≤", in words a player reads without a mouse
 * (I-64 requirement 4.5).
 */
import { describe, expect, it } from "vitest";
import { screen } from "@testing-library/react";
import { renderWithIntl } from "@/test/render";
import type { MetaShift } from "@/modules/meta-insights/domain/history";
import { MetaShiftsSection } from "./MetaShiftsSection";

const ENTERED: MetaShift = {
  kind: "entered",
  name: "The One Ring",
  current: 0.4,
  deltaAtLeast: 0.05,
};

const ROSE: MetaShift = {
  kind: "rose",
  name: "Sol Ring",
  baseline: 0.7,
  current: 0.85,
  delta: 0.15,
};

const LEFT: MetaShift = {
  kind: "left",
  name: "Mana Crypt",
  baseline: 0.42,
  deltaAtMost: -0.07,
};

const WHY_AT_LEAST = "Below the list before, so the rise is a lower bound";
const WHY_AT_MOST = "Below the list now, so the fall is an upper bound";

function renderShifts(movements: readonly MetaShift[]) {
  return renderWithIntl(
    <MetaShiftsSection
      shifts={{
        report: {
          baselineCapturedOn: "2026-07-25T12:00:00.000Z",
          currentCapturedOn: "2026-08-22T12:00:00.000Z",
          spanDays: 28,
          shifts: movements,
        },
        movements,
        isLoading: false,
        error: null,
        snapshotCount: 2,
      }}
    />
  );
}

describe("MetaShiftsSection bounds", () => {
  it("says under the list why a card new in the list rose by at least its figure", () => {
    renderShifts([ENTERED]);

    expect(screen.getByText(WHY_AT_LEAST)).toBeInTheDocument();
  });

  it("says under the list why a card out of the list has a bound for a figure", () => {
    renderShifts([LEFT]);

    expect(screen.getByText(WHY_AT_MOST)).toBeInTheDocument();
  });

  it("explains only the signs the list shows", () => {
    const { unmount } = renderShifts([ROSE]);
    expect(screen.queryByText("≥")).not.toBeInTheDocument();
    expect(screen.queryByText("≤")).not.toBeInTheDocument();
    unmount();

    renderShifts([ROSE, ENTERED]);
    expect(screen.getByText("≥")).toBeInTheDocument();
    expect(screen.queryByText("≤")).not.toBeInTheDocument();
  });

  it("says it once, however many cards share the sign", () => {
    renderShifts([ENTERED, { ...ENTERED, name: "Mana Vault" }]);

    expect(screen.getAllByText(WHY_AT_LEAST)).toHaveLength(1);
  });

  it("keeps nothing in a hover title, which touch and keyboard never show", () => {
    const { container } = renderShifts([ENTERED, LEFT]);

    expect(container.querySelectorAll("[title]")).toHaveLength(0);
  });
});
