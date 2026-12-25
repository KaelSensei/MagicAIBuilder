/**
 * A note of the import dialog on something the deck will not hold as the list writes it: names
 * not found, cards refused or shortened, tags left out. It carries the warning icon, so it does
 * not stand out by its hue alone (I-49 requirement 2.5).
 *
 * Deck-building context, UI. Not responsible for: the words, or the live region around them.
 *
 * @module components/deck/ImportNote
 */
import type { ReactNode } from "react";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";

interface ImportNoteProps {
  /** `alert` for what an import that just ran left out; none in a preview the player is reading. */
  readonly role?: "alert";
  /** Text size, and the box when the note has one; the surrounding text's size otherwise. */
  readonly className?: string;
  readonly children: ReactNode;
}

/** The warning icon with the note's sentences beside it. */
export function ImportNote({ role, className, children }: ImportNoteProps) {
  return (
    <div
      role={role}
      className={cn(
        "flex items-start gap-2 text-[var(--tone-warning)]",
        className
      )}
    >
      <StatusIcon status="warn" className="mt-0.5" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}
