"use client";
/**
 * One choice an export target's row offers (I-50 requirement 1.5: each off
 * until ticked): a checkbox named by its visible label.
 *
 * Deck interchange, UI. Not responsible for which choices a row offers
 * (`ExportTargetOptions`) or for what a choice changes in the file (the
 * target's exporter).
 *
 * @module components/deck/ExportOptionBox
 */

interface ExportOptionBoxProps {
  /** The visible label, which also names the checkbox. */
  readonly label: string;
  readonly checked: boolean;
  /** Called with the new state once the player ticks or unticks the box. */
  readonly onChange: (checked: boolean) => void;
}

/**
 * The whole label is the target, at least 24 px tall (WCAG 2.2 SC 2.5.8), as
 * the I-04 fixes size the dialog's other controls.
 */
export function ExportOptionBox({
  label,
  checked,
  onChange,
}: ExportOptionBoxProps) {
  return (
    <label className="flex min-h-6 items-center gap-2 text-xs text-[var(--text-secondary)]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
      {label}
    </label>
  );
}
