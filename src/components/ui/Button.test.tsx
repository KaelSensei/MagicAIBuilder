/**
 * Pins the shared button's class set, so that exporting its variants for
 * links (master plan P1-50, audit com S-11) cannot shift what every button in
 * the app already renders.
 */
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { Button } from "./Button";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "./target-size";

/**
 * What every button carries, whatever its variant and size. Keyboard
 * focus is the shared `--focus-ring` outline (design audit S1); it was an
 * `--accent` ring, at 2.76:1 on the dark surface. Under a finger every button
 * is 44 px high (I-117 requirement 6.1).
 */
const BUTTON_BASE =
  "inline-flex items-center justify-center gap-1.5 [@media(pointer:coarse)]:min-h-11 font-medium transition-colors outline-[var(--focus-ring)] [outline-width:2px] outline-offset-2 focus-visible:outline-solid disabled:cursor-not-allowed disabled:opacity-50";

/** One class list, for the exact form of `toHaveClass`, which takes a single string. */
function classList(...parts: readonly string[]): string {
  return parts.join(" ");
}

describe("Button", () => {
  it("grows to the large button of a call to action on request", () => {
    render(<Button size="lg">Start</Button>);

    expect(screen.getByRole("button", { name: "Start" })).toHaveClass(
      "rounded-[var(--radius-control)]",
      "px-5",
      "py-2.5",
      "text-sm",
      "bg-[var(--accent)]",
      "text-[var(--on-accent)]"
    );
  });

  // The label is `--on-accent`, never white: the dark theme's fill is near-white.
  it("is the small filled button by default, and a plain button rather than a submit", () => {
    render(<Button>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveClass(
      classList(
        BUTTON_BASE,
        "bg-[var(--accent)]",
        "text-[var(--on-accent)]",
        "shadow-[var(--lumen-shadow-sm)]",
        "hover:bg-[var(--accent-hover)]",
        "rounded-[var(--radius-control)]",
        "px-3.5",
        "py-2",
        "text-sm"
      ),
      { exact: true }
    );
  });

  it("draws the quiet outline at medium size on request, with the caller's classes last", () => {
    render(
      <Button variant="secondary" size="md" className="mt-2">
        Cancel
      </Button>
    );

    expect(screen.getByRole("button", { name: "Cancel" })).toHaveClass(
      classList(
        BUTTON_BASE,
        "border",
        "border-[var(--line)]",
        "bg-[var(--surface)]",
        "text-[var(--text-secondary)]",
        "hover:border-[var(--border)]",
        "hover:bg-[var(--surface-hover)]",
        "hover:text-[var(--text-primary)]",
        "rounded-[var(--radius-control)]",
        "px-4",
        "py-2.5",
        "text-sm",
        "mt-2"
      ),
      { exact: true }
    );
  });

  it("is a square a thumb can press when it holds an icon alone", () => {
    render(<Button size="icon" aria-label="Close" />);

    expect(screen.getByRole("button", { name: "Close" })).toHaveClass(
      TOUCH_MIN_HEIGHT,
      TOUCH_MIN_WIDTH
    );
  });
});
