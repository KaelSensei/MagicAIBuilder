"use client";
/**
 * A key drawn as a keycap, in the shortcut list and beside quick add's commands.
 *
 * @module layout/Keybadge
 */

/** The keycap of one key or chord, printed as given. */
export function Keybadge({ label }: { readonly label: string }) {
  return (
    <kbd className="inline-flex items-center justify-center min-w-[1.75rem] h-6 px-1.5 rounded border border-[var(--line)] bg-[var(--background)] text-xs font-mono text-[var(--text-primary)] shadow-sm">
      {label}
    </kbd>
  );
}
