/** Where an info button's panel goes: beside its button and inside the window, whatever its size. */
import { describe, expect, it } from "vitest";
import { isOutOfView, placeHelpTip } from "./place-help-tip";

const PHONE = { width: 360, height: 780 };
const PANEL = { width: 288, height: 160 };

/** A 24 px button whose top left corner is there. */
function buttonAt(left: number, top: number) {
  return { left, top, bottom: top + 24 };
}

describe("the place of an info button's panel", () => {
  it("is under the button, from its left edge", () => {
    expect(placeHelpTip(buttonAt(20, 100), PANEL, PHONE)).toEqual({
      left: 20,
      top: 128,
    });
  });

  it("moves left near the right edge of a phone", () => {
    expect(placeHelpTip(buttonAt(320, 100), PANEL, PHONE).left).toBe(64);
  });

  it("never leaves the left edge", () => {
    expect(placeHelpTip(buttonAt(2, 100), PANEL, PHONE).left).toBe(8);
  });

  it("is under the button as long as it just fits there", () => {
    expect(placeHelpTip(buttonAt(20, 584), PANEL, PHONE).top).toBe(612);
    expect(placeHelpTip(buttonAt(20, 585), PANEL, PHONE).top).toBe(421);
  });

  it("stays in the window when neither side has the room", () => {
    const tall = { width: 288, height: 700 };

    expect(placeHelpTip(buttonAt(20, 400), tall, PHONE).top).toBe(72);
  });
});

describe("a button scrolled out of the window", () => {
  it.each([
    { top: -25, gone: true },
    { top: -24, gone: false },
    { top: 780, gone: false },
    { top: 781, gone: true },
  ])("at $top px: $gone", ({ top, gone }) => {
    expect(isOutOfView(buttonAt(20, top), PHONE)).toBe(gone);
  });
});
