/**
 * One line that says what failed or what a field refuses, read aloud when it appears.
 *
 * Shared kernel (ui). The words carry the error; the danger tone, readable in both themes, only
 * adds to them (I-49 requirement 2.5). A notice with its own box draws a `StatusIcon` instead.
 *
 * @module ui/ErrorLine
 */
import type { ReactNode } from "react";
import { cn } from "./utils";

interface ErrorLineProps {
  /** For the field's `aria-describedby`. */
  readonly id?: string;
  /** Size and placement; 12 px unless the caller says otherwise. */
  readonly className?: string;
  readonly children: ReactNode;
}

/** An alert in the danger tone. Mount it when the error happens, so it is announced. */
export function ErrorLine({ id, className, children }: ErrorLineProps) {
  return (
    <p
      id={id}
      role="alert"
      className={cn("text-xs text-[var(--tone-danger)]", className)}
    >
      {children}
    </p>
  );
}
