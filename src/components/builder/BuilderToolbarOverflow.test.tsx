import { act, fireEvent, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { describe, expect, it } from "vitest";
import { BuilderToolbarOverflow } from "@/components/builder/BuilderToolbarOverflow";
import { renderWithIntl } from "@/test/render-with-intl";

function renderOverflow(more?: ReactNode) {
  renderWithIntl(
    <>
      <BuilderToolbarOverflow>
        <button type="button">Duplicate</button>
        <button type="button">Bulk Edit</button>
        {more}
      </BuilderToolbarOverflow>
      <button type="button">Elsewhere on the page</button>
      <dialog open aria-label="Shortcuts">
        <button type="button">Close the shortcuts</button>
      </dialog>
    </>
  );
  return screen.getByRole("button", { name: "More actions" });
}

/** A press as the browser sends it: the pointer first, then the click. */
function press(name: string) {
  const target = screen.getByRole("button", { name });
  fireEvent.pointerDown(target);
  fireEvent.click(target);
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

  it("characterization: stays open on Escape pressed on its own button", () => {
    const trigger = renderOverflow();
    fireEvent.click(trigger);

    fireEvent.keyDown(trigger, { key: "Escape" });

    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("closes when its button is pressed again", () => {
    const trigger = renderOverflow();
    fireEvent.click(trigger);

    fireEvent.click(trigger);

    expect(screen.queryByRole("region", { name: "More actions" })).toBeNull();
  });

  it("closes on a press anywhere else on the page", () => {
    const trigger = renderOverflow();
    press("More actions");

    press("Elsewhere on the page");

    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("region", { name: "More actions" })).toBeNull();
  });

  it("opens again after such a press", () => {
    const trigger = renderOverflow();
    press("More actions");
    press("Elsewhere on the page");

    press("More actions");

    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("stays open on a press on one of its actions", () => {
    const trigger = renderOverflow();
    press("More actions");

    press("Duplicate");

    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  // Closing would unmount the action, and the dialog it opened with it.
  it("stays open on a press in a dialog one of its actions opened", () => {
    const trigger = renderOverflow(
      createPortal(<button type="button">Confirm</button>, document.body)
    );
    press("More actions");

    press("Confirm");

    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  it("stays open under a dialog of the page, which gives the focus back to it", () => {
    const trigger = renderOverflow();
    press("More actions");

    press("Close the shortcuts");

    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  // Quick add's "Go to the card search" focuses a field the open actions would cover.
  it("closes when the focus goes elsewhere on the page", () => {
    const trigger = renderOverflow();
    press("More actions");

    act(() =>
      screen.getByRole("button", { name: "Elsewhere on the page" }).focus()
    );

    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });

  it("stays open while the focus moves between its actions, or into a dialog", () => {
    const trigger = renderOverflow();
    press("More actions");

    act(() => screen.getByRole("button", { name: "Duplicate" }).focus());
    act(() =>
      screen.getByRole("button", { name: "Close the shortcuts" }).focus()
    );

    expect(trigger).toHaveAttribute("aria-expanded", "true");
  });

  // Owner decision 2026-12-21: 44 px for primary actions on touch.
  it("shows on a phone and on a tablet, with a 44 px target on a coarse pointer", () => {
    const trigger = renderOverflow();

    expect(trigger).toHaveClass("[@media(pointer:coarse)]:min-h-11");
    expect(trigger.parentElement).toHaveClass("sm:max-md:hidden", "lg:hidden");
  });
});
