/**
 * The card note editor leaves the app's keyboard-focus outline visible.
 *
 * Design audit S1 (2026-11-25): the note field hid its outline and drew no
 * other focus style, so a keyboard player could not see that it had focus.
 * The outline itself comes from the base layer of `globals.css`.
 */
import { fireEvent, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { HIDES_FOCUS_OUTLINE } from "@/test/focus-outline";
import { renderWithIntl } from "@/test/render-with-intl";
import { CardNoteInline } from "./CardNoteInline";

describe("CardNoteInline", () => {
  it("leaves the app's focus outline visible on the note field", () => {
    renderWithIntl(<CardNoteInline cardId="card-1" cardName="Sol Ring" />);

    fireEvent.click(
      screen.getByRole("button", { name: "Add a note to Sol Ring" })
    );

    expect(
      screen.getByRole("textbox", { name: "Note on Sol Ring" }).className
    ).not.toMatch(HIDES_FOCUS_OUTLINE);
  });
});

/**
 * I-04 accessibility bundle 5: the note button at the end of a deck list row,
 * beside the row's other icon buttons (#2027, #2028).
 */
describe("the note button on touch screens", () => {
  // characterization: a written note marks its row, so its button never hides.
  it("keeps the button of a card with a note visible at rest, in amber", () => {
    renderWithIntl(
      <CardNoteInline cardId="card-1" cardName="Sol Ring" notes="Turn one" />
    );

    const edit = screen.getByRole("button", {
      name: "Edit the note on Sol Ring",
    });
    expect(edit).not.toHaveClass("opacity-0");
    expect(edit).toHaveClass("text-[var(--text-primary)]");
  });

  // A touch screen has no hover, so a control revealed on hover alone never
  // shows there (WCAG 2.2 SC 2.4.7).
  it("shows Add a note on screens without hover", () => {
    renderWithIntl(<CardNoteInline cardId="card-1" cardName="Sol Ring" />);

    expect(
      screen.getByRole("button", { name: "Add a note to Sol Ring" })
    ).toHaveClass("[@media(hover:none)]:opacity-100");
  });

  // WCAG 2.2 SC 2.5.8: 24 px at least, and the 32 px of the row's other icon
  // buttons on a screen without hover. It was 16 px.
  it("makes Add a note a target of 24 px, and 32 px on touch screens", () => {
    renderWithIntl(<CardNoteInline cardId="card-1" cardName="Sol Ring" />);

    expect(
      screen.getByRole("button", { name: "Add a note to Sol Ring" })
    ).toHaveClass(
      "h-6",
      "w-6",
      "[@media(hover:none)]:h-8",
      "[@media(hover:none)]:w-8"
    );
  });

  it("makes Edit the note a target of 24 px, and 32 px on touch screens", () => {
    renderWithIntl(
      <CardNoteInline cardId="card-1" cardName="Sol Ring" notes="Turn one" />
    );

    expect(
      screen.getByRole("button", { name: "Edit the note on Sol Ring" })
    ).toHaveClass(
      "h-6",
      "w-6",
      "[@media(hover:none)]:h-8",
      "[@media(hover:none)]:w-8"
    );
  });
});
