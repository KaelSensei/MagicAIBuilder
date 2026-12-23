/**
 * The parts of one line of the designations panel: its state as text, and its buttons.
 *
 * Context: playtest, the UI. `DesignationsPanel.tsx` builds every line from them.
 * Not responsible for: what a line says or sends (`DesignationsPanel.tsx`).
 */
import type { ReactNode } from "react";
import { TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

/** A small button of the panel, 44 px wide at least on a touch screen. */
export const BUTTON_CLASS = cn(
  TOUCH_MIN_WIDTH,
  "shrink-0 rounded px-2 py-1 bg-[var(--surface-hover)] text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] disabled:cursor-not-allowed disabled:opacity-50"
);

/** The buttons of a line that has several long ones: they wrap together, to the right. */
export const CONTROLS_CLASS = "ml-auto flex flex-wrap justify-end gap-2";

/** One line of the panel: the state as text, then its controls. */
export function Row({
  status,
  children,
}: {
  readonly status: string;
  readonly children: ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-2 text-xs">
      <span className="mr-auto text-[var(--text-primary)] tabular-nums">
        {status}
      </span>
      {children}
    </li>
  );
}

interface ActionButtonProps {
  readonly label: string;
  /** The accessible name, for a label too short to say what it changes; the label otherwise. */
  readonly name?: string;
  readonly onClick: () => void;
  readonly disabled?: boolean;
}

/** A native button, named by its visible text unless `name` says more. */
export function ActionButton({
  label,
  name,
  onClick,
  disabled = false,
}: ActionButtonProps) {
  return (
    <button
      type="button"
      aria-label={name}
      disabled={disabled}
      onClick={onClick}
      className={BUTTON_CLASS}
    >
      {label}
    </button>
  );
}
