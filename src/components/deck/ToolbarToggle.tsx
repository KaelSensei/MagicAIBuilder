/**
 * A button of the main zone's toolbar that opens a bar under it: the in-deck
 * filter, or the selection of several cards.
 *
 * Deck building (ui).
 *
 * @module deck/ToolbarToggle
 */
import type { LucideIcon } from "lucide-react";
import type { ComponentProps } from "react";
import { cn } from "@/components/ui/utils";

interface ToolbarToggleProps extends Omit<
  ComponentProps<"button">,
  "type" | "className" | "children"
> {
  readonly icon: LucideIcon;
  readonly label: string;
  /** Whether its bar is open. The caller also says so to assistive technology. */
  readonly isOn: boolean;
}

/** The button: 24 px high for a mouse and 44 px on a coarse pointer. */
export function ToolbarToggle({
  icon: Icon,
  label,
  isOn,
  ...button
}: Readonly<ToolbarToggleProps>) {
  return (
    <button
      {...button}
      type="button"
      className={cn(
        "flex min-h-6 items-center gap-1 rounded px-2 text-xs max-sm:px-1.5 transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11",
        isOn
          ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
          : "text-[var(--text-secondary)]"
      )}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </button>
  );
}
