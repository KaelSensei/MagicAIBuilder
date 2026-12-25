"use client";
/**
 * What a command's row shows in the quick-add palette.
 *
 * Card catalog, quick add (I-37 slice 22). The name wraps rather than cuts, so
 * that a long one reads whole on a phone.
 *
 * @module search/QuickAddCommandCells
 */
import { Keybadge } from "@/components/layout/Keybadge";
import type { QuickAddCommand } from "@/lib/search/quick-add-options";

/** The command's whole name, why it cannot act now if so, and its key. */
export function QuickAddCommandCells({
  command,
}: {
  readonly command: QuickAddCommand;
}) {
  const { name, shortcut, unavailable } = command;
  return (
    <>
      <span className="min-w-0 flex-1 text-sm">
        <span
          className={
            unavailable === null
              ? "text-[var(--text-primary)]"
              : "text-[var(--text-secondary)]"
          }
        >
          {name}
        </span>
        {unavailable !== null && (
          <span className="block text-xs text-[var(--text-secondary)]">
            {unavailable}
          </span>
        )}
      </span>
      {shortcut !== null && (
        <span className="shrink-0">
          <Keybadge label={shortcut} />
        </span>
      )}
    </>
  );
}
