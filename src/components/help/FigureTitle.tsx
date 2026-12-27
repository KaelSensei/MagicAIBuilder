"use client";
/**
 * The title of a block of figures, with the info button that explains it (I-64
 * requirement 4.3). The button stands beside the heading, not in it, so that
 * the heading keeps its name.
 *
 * Site context, ui.
 *
 * @module components/help/FigureTitle
 */
import { cn } from "@/components/ui/utils";
import type { TipStatId } from "@/lib/help/stat-registry";
import { StatTip } from "./StatTip";

interface FigureTitleProps {
  readonly stat: TipStatId;
  readonly title: string;
  /** The heading's level on its page. */
  readonly as?: "h2" | "h3";
  readonly className?: string;
}

/** The heading, then "About {title}". */
export function FigureTitle({
  stat,
  title,
  as: Heading = "h3",
  className,
}: FigureTitleProps) {
  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Heading className="text-xs text-[var(--text-secondary)]">
        {title}
      </Heading>
      <StatTip stat={stat} term={title} />
    </div>
  );
}
