"use client";
/**
 * A labelled choice of one of the deck's lists.
 *
 * Deck building (ui), loaded with the dialogs that compare two lists.
 *
 * @module builder/builds/ListSelect
 */
import { useId, type ReactNode } from "react";
import { fieldShellClassName } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

/** The label over the field. */
export function ListSelect({
  label,
  value,
  onChange,
  children,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  /** The `<option>`s. */
  readonly children: ReactNode;
}) {
  const id = useId();
  return (
    <div className="min-w-0 space-y-1">
      <label
        htmlFor={id}
        className="block text-xs font-medium text-[var(--text-secondary)]"
      >
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className={cn(
          fieldShellClassName,
          TOUCH_MIN_HEIGHT,
          "w-full min-w-0 px-2 py-1.5"
        )}
      >
        {children}
      </select>
    </div>
  );
}
