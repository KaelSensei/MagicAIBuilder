/**
 * A button of the main zone's toolbar: its icon and its words. "Find a card",
 * "Select several" and "Collapse all" are drawn with it.
 *
 * Deck building (ui). In a toolbar too narrow for every word, from `lg` up, the
 * icon stands alone: the words stay the button's name, and its tooltip (I-37).
 * A screen that cannot hover shows no tooltip, so there the words stay in sight,
 * as on the toolbar's other buttons, and the bar wraps when it has to.
 * The container whose width decides is the bar's, in `ZoneControls`.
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
  /** Whether the bar it opens is open. The caller also says so to assistive technology. */
  readonly isOn?: boolean;
}

/** The button: 24 px high for a mouse and 44 px on a coarse pointer. */
export function ToolbarToggle({
  icon: Icon,
  label,
  isOn = false,
  ...button
}: Readonly<ToolbarToggleProps>) {
  return (
    <button
      {...button}
      type="button"
      className={cn(
        "relative flex min-h-6 items-center gap-1 rounded text-xs transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11 [@media(pointer:coarse)]:min-w-11",
        isOn
          ? "bg-[var(--accent-soft)] text-[var(--text-primary)]"
          : "text-[var(--text-secondary)]"
      )}
    >
      {/* The tooltip is the hidden icon's, not the button's: there it would be
          a description too, and a screen reader would say the words twice. */}
      <span
        aria-hidden="true"
        title={label}
        className="flex grow items-center justify-center self-stretch pl-2 max-sm:pl-1.5 lg:@max-[68rem]:[@media(hover:hover)]:pr-2"
      >
        <Icon className="h-3 w-3" />
      </span>
      <span className="pr-2 max-sm:pr-1.5 lg:@max-[68rem]:[@media(hover:hover)]:sr-only">
        {label}
      </span>
    </button>
  );
}
