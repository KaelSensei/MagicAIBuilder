/**
 * "Sign out all my other devices", the box of a form that changes what opens
 * the account (I-61 requirement 1.8).
 *
 * @module components/settings/security/EndOthersBox
 */
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

interface EndOthersBoxProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

/** The box and its label, which is part of the target. */
export function EndOthersBox({ label, checked, onChange }: EndOthersBoxProps) {
  return (
    <label
      className={cn(
        "flex items-center gap-2.5 text-[var(--text-primary)]",
        TOUCH_MIN_HEIGHT
      )}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 accent-[var(--accent)]"
      />
      <span>{label}</span>
    </label>
  );
}
