/**
 * Which presses on a main deck card tick it, which keys tick them all, and
 * which keep their own meaning.
 */
import { fireEvent, render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import { describe, expect, it, vi } from "vitest";
import { pickOnModifiedClick, selectAllOnShortcut } from "./card-picking";

/** A card's row: a button, the fields and the link it can hold, and an open menu elsewhere on the page. */
function renderRow({ isOn }: { readonly isOn: boolean }) {
  const toggle = vi.fn();
  const open = vi.fn();
  render(
    <div
      onClickCapture={pickOnModifiedClick(
        { isOn, ids: new Set(), toggle },
        "sol-ring"
      )}
    >
      <button type="button" onClick={open}>
        Sol Ring
      </button>
      <input aria-label="Note" />
      <a href="#printing">Printing</a>
      {createPortal(
        <button type="button" onClick={open}>
          Menu entry
        </button>,
        document.body
      )}
    </div>
  );
  return { toggle, open };
}

describe("a press on a card of the main deck", () => {
  it.each([{ ctrlKey: true }, { metaKey: true }])(
    "ticks the card and does nothing else, with %o",
    (keys) => {
      const { toggle, open } = renderRow({ isOn: false });

      const isDefaultKept = fireEvent.click(screen.getByText("Sol Ring"), keys);

      expect(toggle).toHaveBeenCalledExactlyOnceWith("sol-ring", false);
      expect(open).not.toHaveBeenCalled();
      expect(isDefaultKept).toBe(false);
    }
  );

  it("extends the selection with Shift, once the player is selecting", () => {
    const { toggle, open } = renderRow({ isOn: true });

    fireEvent.click(screen.getByText("Sol Ring"), { shiftKey: true });

    expect(toggle).toHaveBeenCalledExactlyOnceWith("sol-ring", true);
    expect(open).not.toHaveBeenCalled();
  });

  it("keeps its meaning with Shift before that, and without a key", () => {
    const { toggle, open } = renderRow({ isOn: false });

    fireEvent.click(screen.getByText("Sol Ring"), { shiftKey: true });
    fireEvent.click(screen.getByText("Sol Ring"));

    expect(open).toHaveBeenCalledTimes(2);
    expect(toggle).not.toHaveBeenCalled();
  });

  it("keeps its meaning without a key while the player selects", () => {
    const { toggle, open } = renderRow({ isOn: true });

    fireEvent.click(screen.getByText("Sol Ring"));

    expect(open).toHaveBeenCalledOnce();
    expect(toggle).not.toHaveBeenCalled();
  });

  it("is left to a field, a link, and a menu the row opened elsewhere on the page", () => {
    const { toggle, open } = renderRow({ isOn: true });

    fireEvent.click(screen.getByRole("textbox"), { shiftKey: true });
    fireEvent.click(screen.getByRole("link"), { ctrlKey: true });
    fireEvent.click(screen.getByText("Menu entry"), { ctrlKey: true });

    expect(toggle).not.toHaveBeenCalled();
    expect(open).toHaveBeenCalledOnce();
  });
});

/** The open deck: a button, the fields it can hold, and an open dialog elsewhere on the page. */
function renderDeck() {
  const selectAll = vi.fn();
  render(
    <div onKeyDown={selectAllOnShortcut(selectAll)}>
      <button type="button">Sol Ring</button>
      <input aria-label="Find" />
      <textarea aria-label="Note" />
      <select aria-label="Category" />
      {createPortal(<button type="button">Dialog</button>, document.body)}
    </div>
  );
  return { selectAll };
}

describe("a key pressed in the open deck", () => {
  it.each([
    { key: "a", ctrlKey: true },
    { key: "a", metaKey: true },
    { key: "A", ctrlKey: true },
  ])("ticks every card and leaves the page's text alone, with %o", (keys) => {
    const { selectAll } = renderDeck();

    const isDefaultKept = fireEvent.keyDown(screen.getByText("Sol Ring"), keys);

    expect(selectAll).toHaveBeenCalledOnce();
    expect(isDefaultKept).toBe(false);
  });

  it.each([
    { key: "a" },
    { key: "b", ctrlKey: true },
    { key: "a", ctrlKey: true, altKey: true },
    { key: "a", ctrlKey: true, shiftKey: true },
  ])("keeps its meaning with %o", (keys) => {
    const { selectAll } = renderDeck();

    const isDefaultKept = fireEvent.keyDown(screen.getByText("Sol Ring"), keys);

    expect(selectAll).not.toHaveBeenCalled();
    expect(isDefaultKept).toBe(true);
  });

  it.each(["Find", "Note", "Category"])(
    "keeps its meaning in a field (%s)",
    (field) => {
      const { selectAll } = renderDeck();

      const isDefaultKept = fireEvent.keyDown(screen.getByLabelText(field), {
        key: "a",
        ctrlKey: true,
      });

      expect(selectAll).not.toHaveBeenCalled();
      expect(isDefaultKept).toBe(true);
    }
  );

  it("keeps its meaning in a dialog the deck opened", () => {
    const { selectAll } = renderDeck();

    fireEvent.keyDown(screen.getByText("Dialog"), { key: "a", ctrlKey: true });

    expect(selectAll).not.toHaveBeenCalled();
  });
});
