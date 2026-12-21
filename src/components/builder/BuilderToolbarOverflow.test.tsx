import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { BuilderToolbarOverflow } from "@/components/builder/BuilderToolbarOverflow";
import { renderWithIntl } from "@/test/render-with-intl";

function renderOverflow() {
  renderWithIntl(
    <BuilderToolbarOverflow>
      <button type="button">Duplicate</button>
      <button type="button">Bulk Edit</button>
    </BuilderToolbarOverflow>
  );
  return screen.getByRole("button", { name: "More actions" });
}

// I-117 requirement 3.2: below `sm` the secondary toolbar actions move into
// one overflow menu; owner decision 2026-12-21, they are moved, not removed.
describe("BuilderToolbarOverflow", () => {
  it("keeps the secondary actions out of sight until the player opens it", () => {
    const trigger = renderOverflow();

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Duplicate" })).toBeNull();
  });

  it("holds the secondary actions once opened", () => {
    const trigger = renderOverflow();

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const menu = screen.getByRole("region", { name: "More actions" });
    expect(trigger).toHaveAttribute("aria-controls", menu.id);
    expect(screen.getByRole("button", { name: "Duplicate" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Bulk Edit" })).toBeVisible();
  });

  it("closes on Escape and gives the focus back to its button", () => {
    const trigger = renderOverflow();
    fireEvent.click(trigger);

    fireEvent.keyDown(screen.getByRole("button", { name: "Duplicate" }), {
      key: "Escape",
    });

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "More actions" })).toBeNull();
    expect(trigger).toHaveFocus();
  });

  it("closes when its button is pressed again", () => {
    const trigger = renderOverflow();
    fireEvent.click(trigger);

    fireEvent.click(trigger);

    expect(screen.queryByRole("region", { name: "More actions" })).toBeNull();
  });

  // Owner decision 2026-12-21: 44 px for primary actions on touch.
  it("shows only below sm, with a 44 px target on a coarse pointer", () => {
    const trigger = renderOverflow();

    expect(trigger).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    expect(trigger.parentElement).toHaveClass("sm:hidden");
  });
});
