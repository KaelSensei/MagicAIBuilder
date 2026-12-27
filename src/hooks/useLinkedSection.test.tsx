import { render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { useLinkedSection } from "./useLinkedSection";

const scrolled = vi.fn<(id: string) => void>();

// jsdom has no layout, so it has no scrollIntoView.
Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
  configurable: true,
  value: function (this: HTMLElement) {
    scrolled(this.id);
  },
});

const ANCHORS = ["primer-ramp", "primer-ramp-2"];

function Guide() {
  useLinkedSection(ANCHORS);
  return ANCHORS.map((id) => <h2 key={id} id={id} />);
}

afterEach(() => {
  scrolled.mockReset();
  vi.unstubAllGlobals();
  window.location.hash = "";
});

it("brings the section the address names to the screen", () => {
  window.location.hash = "#primer-ramp-2";

  render(<Guide />);

  expect(scrolled.mock.calls).toEqual([["primer-ramp-2"]]);
});

it.each(["", "#comment-1"])(
  "moves nothing when the address ends with '%s'",
  (hash) => {
    window.location.hash = hash;

    render(<Guide />);

    expect(scrolled).not.toHaveBeenCalled();
  }
);

it("leaves a reader who is already further down where they are", () => {
  window.location.hash = "#primer-ramp-2";
  vi.stubGlobal("scrollY", 400);

  render(<Guide />);

  expect(scrolled).not.toHaveBeenCalled();
});
