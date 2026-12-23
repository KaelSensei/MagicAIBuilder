/**
 * Holding a finger on a main deck card ticks it, and nothing else: no drag, no
 * menu, no opened card when the finger lifts.
 */
import { act, createEvent, fireEvent, render, screen } from "@testing-library/react";
import { createPortal } from "react-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useCardPickGestures } from "./use-card-pick-gestures";

/** jsdom 26 has no `PointerEvent`: this one carries what the gestures read. */
class FakePointerEvent extends MouseEvent {
  readonly pointerType: string;
  readonly isPrimary: boolean;

  constructor(type: string, init: PointerEventInit = {}) {
    super(type, init);
    this.pointerType = init.pointerType ?? "";
    this.isPrimary = init.isPrimary ?? false;
  }
}

const toggle = vi.fn();
const open = vi.fn();
const PICKING = { isOn: false, ids: new Set<string>(), toggle };

/** A card's row: its image, its drag grip, a field, and a menu open elsewhere on the page. */
function Row() {
  const gestures = useCardPickGestures(PICKING, "sol-ring");
  return (
    <div {...gestures}>
      <button type="button" onClick={open}>
        Sol Ring
      </button>
      <button type="button" aria-roledescription="draggable">
        Drag
      </button>
      <textarea aria-label="Note" />
      {createPortal(<button type="button">Menu entry</button>, document.body)}
    </div>
  );
}

const TOUCH = {
  pointerType: "touch",
  isPrimary: true,
  clientX: 100,
  clientY: 100,
};
const card = () => screen.getByRole("button", { name: "Sol Ring" });
/** A click as a pointer makes it; a key's click has no `detail`. */
const POINTER_CLICK = { detail: 1 };

/** Lets time pass with the finger down. */
function wait(ms: number): void {
  act(() => vi.advanceTimersByTime(ms));
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  vi.stubGlobal("PointerEvent", FakePointerEvent);
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("a finger held on a card", () => {
  it("ticks the card after half a second, once", () => {
    render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    wait(499);
    expect(toggle).not.toHaveBeenCalled();
    wait(1);
    expect(toggle).toHaveBeenCalledExactlyOnceWith("sol-ring", false);

    wait(2000);
    expect(toggle).toHaveBeenCalledOnce();
  });

  it("does not open the card when it lifts, and the next tap does", () => {
    render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    wait(500);
    fireEvent.pointerUp(card(), TOUCH);
    fireEvent.click(card(), POINTER_CLICK);
    expect(open).not.toHaveBeenCalled();

    fireEvent.pointerDown(card(), TOUCH);
    fireEvent.pointerUp(card(), TOUCH);
    fireEvent.click(card(), POINTER_CLICK);
    expect(open).toHaveBeenCalledOnce();
    expect(toggle).toHaveBeenCalledOnce();
  });

  // The selection bar takes the toolbar's place, and the cards move under the finger.
  it("presses nothing of what came under the finger when it lifts", () => {
    render(
      <>
        <Row />
        <button type="button" onClick={open}>
          Creatures
        </button>
      </>
    );
    const heading = screen.getByRole("button", { name: "Creatures" });

    fireEvent.pointerDown(card(), TOUCH);
    wait(500);
    fireEvent.pointerUp(card(), TOUCH);
    fireEvent.click(heading, POINTER_CLICK);
    expect(open).not.toHaveBeenCalled();

    fireEvent.pointerDown(heading, TOUCH);
    fireEvent.pointerUp(heading, TOUCH);
    fireEvent.click(heading, POINTER_CLICK);
    expect(open).toHaveBeenCalledOnce();
  });

  it("leaves the next tap elsewhere its press, when no click followed the finger", () => {
    render(
      <>
        <Row />
        <button type="button" onClick={open}>
          Creatures
        </button>
      </>
    );
    const heading = screen.getByRole("button", { name: "Creatures" });

    fireEvent.pointerDown(card(), TOUCH);
    wait(500);
    fireEvent.pointerUp(card(), TOUCH);
    fireEvent.pointerDown(heading, TOUCH);
    fireEvent.click(heading, POINTER_CLICK);

    expect(open).toHaveBeenCalledOnce();
  });

  it("leaves the keyboard its press, when no click followed the finger", () => {
    render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    wait(500);
    fireEvent.pointerUp(card(), TOUCH);
    fireEvent.click(card());

    expect(open).toHaveBeenCalledOnce();
  });

  // The browser's menu, and its own drag of the image.
  it.each(["contextMenu", "dragStart"] as const)("holds back %s", (event) => {
    render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    const held = createEvent[event](card());
    fireEvent(card(), held);
    expect(held.defaultPrevented).toBe(true);

    fireEvent.pointerUp(card(), TOUCH);
    const free = createEvent[event](card());
    fireEvent(card(), free);
    expect(free.defaultPrevented).toBe(false);
  });
});

describe("a finger that does something else", () => {
  it("ticks nothing when it scrolls", () => {
    render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    fireEvent.pointerMove(card(), { ...TOUCH, clientY: 111 });
    wait(1000);

    expect(toggle).not.toHaveBeenCalled();
  });

  it("still ticks when it only trembles", () => {
    render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    fireEvent.pointerMove(card(), { ...TOUCH, clientX: 106, clientY: 108 });
    wait(500);

    expect(toggle).toHaveBeenCalledOnce();
  });

  it.each(["pointerUp", "pointerCancel"] as const)(
    "ticks nothing when the press ends early (%s)",
    (end) => {
      render(<Row />);

      fireEvent.pointerDown(card(), TOUCH);
      wait(300);
      fireEvent[end](card(), TOUCH);
      wait(1000);

      expect(toggle).not.toHaveBeenCalled();
    }
  );

  it("ticks nothing when a second finger joins it", () => {
    render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    fireEvent.pointerDown(card(), { ...TOUCH, isPrimary: false });
    wait(1000);

    expect(toggle).not.toHaveBeenCalled();
  });

  it("ticks nothing once the row has left the page", () => {
    const { unmount } = render(<Row />);

    fireEvent.pointerDown(card(), TOUCH);
    unmount();
    wait(1000);

    expect(toggle).not.toHaveBeenCalled();
  });
});

describe("a press that is not a finger on the card", () => {
  it("leaves the mouse its own press", () => {
    render(<Row />);

    fireEvent.pointerDown(card(), { ...TOUCH, pointerType: "mouse" });
    wait(1000);

    expect(toggle).not.toHaveBeenCalled();
  });

  it.each([
    ["the drag grip", () => screen.getByRole("button", { name: "Drag" })],
    ["a field", () => screen.getByRole("textbox")],
    ["an open menu", () => screen.getByRole("button", { name: "Menu entry" })],
  ])("leaves %s its own press", (_name, target) => {
    render(<Row />);

    fireEvent.pointerDown(target(), TOUCH);
    wait(1000);

    expect(toggle).not.toHaveBeenCalled();
  });

  it("still ticks the card with Ctrl", () => {
    render(<Row />);

    fireEvent.click(card(), { ctrlKey: true });

    expect(toggle).toHaveBeenCalledExactlyOnceWith("sol-ring", false);
    expect(open).not.toHaveBeenCalled();
  });
});
