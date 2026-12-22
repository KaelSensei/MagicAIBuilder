/**
 * The My Decks grid/list switch, driven as a player would: a named group of
 * two pressed-state buttons, drawn by the shared `SegmentedControl` (I-04).
 *
 * The real next-intl catalogs render (`renderWithProviders`). A small host
 * holds the view the way `/decks` does, starting on the grid, so a press can
 * move the chosen option.
 */
import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_DECKS_SORT,
  type DecksViewMode,
} from "@/lib/deck/deck-listing";
import { renderWithProviders } from "@/test/render";
import { DecksHomeControls } from "./DecksHomeControls";

/** Every view the controls asked for, in order. */
let requestedViews: DecksViewMode[] = [];

/** The controls on the view `/decks` opens on, holding the view as the page does. */
function ControlsHost() {
  const [viewMode, setViewMode] = useState<DecksViewMode>("grid");
  return (
    <DecksHomeControls
      viewMode={viewMode}
      sort={DEFAULT_DECKS_SORT}
      onSetViewMode={(mode) => {
        requestedViews.push(mode);
        setViewMode(mode);
      }}
      onSetSort={() => undefined}
    />
  );
}

/** The visible names of the group's pressed options. */
function pressedViews(group: HTMLElement): readonly (string | null)[] {
  return within(group)
    .queryAllByRole("button", { pressed: true })
    .map((option) => option.textContent);
}

describe("the My Decks view switch", () => {
  beforeEach(() => {
    requestedViews = [];
  });

  it("is a group named « Deck view » whose one pressed option is Grid", () => {
    renderWithProviders(<ControlsHost />);

    const group = screen.getByRole("group", { name: "Deck view" });

    expect(pressedViews(group)).toEqual(["Grid"]);
  });

  // The labels stay visible (32 px `touch` options with side padding) and a
  // hairline shows the track's extent. The chosen option's own 3:1 outline is
  // pinned in `SegmentedControl.test.tsx`.
  it("draws labelled 32 px options on a hairline track", () => {
    renderWithProviders(<ControlsHost />);

    const group = screen.getByRole("group", { name: "Deck view" });

    expect(group).toHaveClass("border", "border-[var(--line)]");
    for (const option of within(group).getAllByRole("button")) {
      expect(option).toHaveClass("min-h-8", "px-3");
      expect(option.querySelector(".sr-only")).toBeNull();
    }
  });

  // Both were `hidden` below 640 px, so a phone had no sort and no list view.
  // The sizes themselves are measured in `e2e/phone/my-decks.authed.spec.ts`.
  it("shows the switch and the sort at every width, on a row of their own on a phone", () => {
    renderWithProviders(<ControlsHost />);

    const row = screen.getByRole("group", { name: "Deck view" }).parentElement;

    expect(row).toContainElement(
      screen.getByRole("combobox", { name: "Sort decks" })
    );
    expect(row).toHaveClass("flex", "w-full", "sm:w-auto");
    expect(row).not.toHaveClass("hidden");
  });

  // I-117 requirement 6.1: 44 px for primary controls on a coarse pointer.
  it("gives the views and the sort 44 px targets on a coarse pointer", () => {
    renderWithProviders(<ControlsHost />);

    const group = screen.getByRole("group", { name: "Deck view" });
    for (const option of within(group).getAllByRole("button")) {
      expect(option).toHaveClass(
        "[@media(pointer:coarse)]:min-h-11",
        "[@media(pointer:coarse)]:min-w-11"
      );
    }
    expect(screen.getByRole("combobox", { name: "Sort decks" })).toHaveClass(
      "[@media(pointer:coarse)]:min-h-11"
    );
  });

  it("asks for the list view when the player presses List, and shows List as the chosen view", async () => {
    const user = userEvent.setup();
    renderWithProviders(<ControlsHost />);
    const group = screen.getByRole("group", { name: "Deck view" });

    await user.click(within(group).getByRole("button", { name: "List" }));

    expect(requestedViews).toEqual(["list"]);
    expect(pressedViews(group)).toEqual(["List"]);
  });

  it("names the switch « Affichage des decks » and its views « Grille » and « Liste » in French", () => {
    renderWithProviders(<ControlsHost />, { locale: "fr" });

    const group = screen.getByRole("group", { name: "Affichage des decks" });

    expect(
      within(group)
        .getAllByRole("button")
        .map((option) => option.textContent)
    ).toEqual(["Grille", "Liste"]);
  });
});
