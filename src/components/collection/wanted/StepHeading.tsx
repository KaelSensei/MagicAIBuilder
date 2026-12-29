"use client";
/**
 * The heading of a step that replaces another in a dialog. It takes the focus as it appears: the
 * button that led to it has left, and a screen reader reads on from here.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/StepHeading
 */
import { useEffect, useRef, type ReactNode } from "react";

export function StepHeading({ children }: { readonly children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => heading.current?.focus(), []);
  return (
    <h3
      ref={heading}
      tabIndex={-1}
      className="text-base font-semibold text-[var(--text-primary)] outline-none"
    >
      {children}
    </h3>
  );
}
