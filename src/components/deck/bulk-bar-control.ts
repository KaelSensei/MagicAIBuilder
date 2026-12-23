/**
 * What the controls of the selection bar share: 24 px high for a mouse and
 * 44 px on a coarse pointer (I-117 requirement 6.1).
 *
 * Deck building (ui).
 *
 * @module deck/bulk-bar-control
 */
import { cn } from "@/components/ui/utils";

/** The height every control of the bar shares. */
export const CONTROL_CLASS =
  "flex min-h-6 shrink-0 items-center text-xs transition-colors disabled:pointer-events-none disabled:opacity-50 [@media(pointer:coarse)]:min-h-11";

/** A button that acts on the ticked cards. */
export const ACTION_CLASS = cn(
  CONTROL_CLASS,
  "gap-1 rounded border border-[var(--accent)]/50 px-2 py-1 text-[var(--accent-text)] hover:bg-[var(--accent)]/10"
);
