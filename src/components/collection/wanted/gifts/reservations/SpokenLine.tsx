"use client";
/**
 * A line that says what became of a press, or how things stand.
 *
 * Collection context (ui). The button that was pressed often leaves with the change, so the line takes
 * the focus: the keyboard stays where it was, and a screen reader reads the news.
 *
 * @module components/collection/wanted/gifts/reservations/SpokenLine
 */
import { useEffect, useRef, type ReactNode } from "react";

export function SpokenLine({
  turn,
  children,
}: {
  /** Moves with each piece of news; the line takes the focus then, and never at 0. */
  readonly turn: number;
  readonly children: ReactNode;
}) {
  const line = useRef<HTMLOutputElement>(null);
  useEffect(() => {
    if (turn > 0) line.current?.focus();
  }, [turn]);
  return (
    <output
      ref={line}
      tabIndex={-1}
      className="block font-medium text-[var(--text-primary)] outline-none"
    >
      {children}
    </output>
  );
}
