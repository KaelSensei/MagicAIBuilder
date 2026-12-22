"use client";
/**
 * One choice of a filter that takes several: a button that stays pressed
 * while its choice applies, and says so to assistive technology.
 *
 * Deck building (ui): the colours of the deck comparison. For one choice among
 * several, use `SegmentedControl`.
 *
 * @module deck/FilterToggle
 */
import type { ReactNode } from "react";

interface FilterToggleProps {
  readonly pressed: boolean;
  readonly onPress: () => void;
  /** The button's visible, translated name; colour is never its only signal. */
  readonly children: ReactNode;
}

/** The toggle button; its group and the group's name are the caller's. */
export function FilterToggle({
  pressed,
  onPress,
  children,
}: FilterToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className="inline-flex min-h-7 items-center gap-1.5 rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] aria-pressed:border-[var(--accent)] aria-pressed:text-[var(--text-primary)]"
    >
      {children}
    </button>
  );
}
