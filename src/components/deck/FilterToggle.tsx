"use client";
/**
 * One choice of a filter that takes several: a button that stays pressed
 * while its choice applies, and says so to assistive technology.
 *
 * Deck building (ui): the colours of the deck comparison, and the commanders,
 * the colours, the brackets and the last edit of the library's filter. 28 px for a mouse, 44 px on a coarse
 * pointer (I-117 requirement 6.1). For one choice among several, use
 * `SegmentedControl`.
 *
 * @module deck/FilterToggle
 */
import type { ReactNode } from "react";

interface FilterToggleProps {
  readonly pressed: boolean;
  readonly onPress: () => void;
  /** The button's visible, translated name; colour is never its only signal. */
  readonly children: ReactNode;
  /**
   * What is read out in place of `children`, when they hold a bare figure. It
   * starts with the same words, so a voice command finds the button (WCAG 2.2,
   * 2.5.3).
   */
  readonly accessibleName?: string;
}

/** The toggle button; its group and the group's name are the caller's. */
export function FilterToggle({
  pressed,
  onPress,
  children,
  accessibleName,
}: FilterToggleProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={accessibleName}
      onClick={onPress}
      className="inline-flex min-h-7 [@media(pointer:coarse)]:min-h-11 items-center gap-1.5 rounded-md border border-[var(--border)] px-2 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:bg-[var(--surface-hover)] aria-pressed:border-[var(--accent)] aria-pressed:text-[var(--text-primary)]"
    >
      {children}
    </button>
  );
}

/** A named group of toggles, in the style of the library filter's fields. */
export function FilterToggleGroup({
  label,
  children,
}: {
  /** The group's visible, translated name. */
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-2 text-xs font-medium text-[var(--text-secondary)]">
        {label}
      </legend>
      <div className="flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}
