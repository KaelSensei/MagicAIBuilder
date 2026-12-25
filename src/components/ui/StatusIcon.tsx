/**
 * The icon of a status: good, information, warning or error, each with a shape
 * of its own, so that no player has to tell two statuses apart by their hue
 * (WCAG 2.2 SC 1.4.1, I-49 requirement 2.5).
 *
 * Shared kernel (ui). The colours are the `--tone-*` tokens of
 * `src/styles/globals.css`, readable in both themes; `STATUS_TEXT_CLASS` gives
 * the same colour to the words beside the icon. Not responsible for: deciding
 * the status, or the tint and the outline of a notice (`--tone-*-fill` and
 * `--tone-*-border`).
 *
 * @module ui/StatusIcon
 */
import {
  AlertTriangle,
  CheckCircle2,
  Info,
  XCircle,
  type LucideIcon,
} from "lucide-react";
import { cn } from "./utils";

/** How things stand, from good to wrong; `info` judges nothing. */
export type Status = "ok" | "info" | "warn" | "error";

/** The text colour of each status, at 4.5:1 or more on every surface. */
export const STATUS_TEXT_CLASS: Readonly<Record<Status, string>> = {
  ok: "text-[var(--tone-success)]",
  info: "text-[var(--tone-info)]",
  warn: "text-[var(--tone-warning)]",
  error: "text-[var(--tone-danger)]",
};

/** The error is a crossed circle: Toast already ships it, an octagon would be one more icon. */
const STATUS_SHAPE: Readonly<Record<Status, LucideIcon>> = {
  ok: CheckCircle2,
  info: Info,
  warn: AlertTriangle,
  error: XCircle,
};

interface StatusIconProps {
  readonly status: Status;
  /** Size and placement; 14 px unless the caller says otherwise. */
  readonly className?: string;
}

/**
 * The icon alone, hidden from a screen reader: the words of the status belong
 * beside it, on screen or in an `sr-only` text.
 */
export function StatusIcon({ status, className }: StatusIconProps) {
  const Shape = STATUS_SHAPE[status];
  return (
    <Shape
      aria-hidden="true"
      data-status={status}
      className={cn(
        "h-3.5 w-3.5 shrink-0",
        STATUS_TEXT_CLASS[status],
        className
      )}
    />
  );
}
