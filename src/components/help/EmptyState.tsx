/**
 * An area that holds nothing yet (I-64 requirement 5.1): what it is for, the
 * one action that fills it, and one link to the help.
 *
 * Site context, ui. For an area the player fills or waits on; a search without
 * a result is not one, nor a check that found nothing to say.
 *
 * @module components/help/EmptyState
 */
import type { ReactNode } from "react";
import { cn } from "@/components/ui/utils";
import { HelpLink, type HelpTarget } from "./HelpLink";

interface EmptyStateProps {
  /** That it is empty, and in one sentence what it is for. */
  readonly children: ReactNode;
  /** The button or link that fills the area; left out when the page has it beside. */
  readonly action?: ReactNode;
  /** Left out when no page of the help speaks of the area. */
  readonly help?: HelpTarget;
  readonly className?: string;
}

/** The words, then the action and the link on one line that wraps. */
export function EmptyState({
  children,
  action,
  help,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-2 text-sm text-[var(--text-secondary)]",
        className
      )}
    >
      <p>{children}</p>
      {(action || help) && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          {action}
          {help && <HelpLink to={help} />}
        </div>
      )}
    </div>
  );
}
