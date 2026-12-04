"use client";
/**
 * The bracket badge's note on the deck's combo lookup (I-77 4.3, issue
 * #1840): a sentence while the lookup has not answered, once it failed or
 * while the list is too short for it, nothing once it answered.
 *
 * Context: deck building (ui), inside `BracketIndicator`. It reads the
 * sentences of the "To reach Bracket N" list (`builder.details.bracketPath`),
 * through `useUncheckedComboFloorNote`, so the badge, its audit and the list
 * word the same state the same way.
 *
 * @module deck/ComboLookupNote
 */
import {
  notCheckedComboReason,
  type ComboData,
} from "@/lib/deck/explain-bracket";
import { useUncheckedComboFloorNote } from "./use-unchecked-combo-floor-note";

interface ComboLookupNoteProps {
  /** The deck's combo data from `comboDataOf`; absent when the caller has none. */
  readonly comboData: ComboData | undefined;
}

/** Says the badge's estimate does not count combos yet, or was made without them. */
export function ComboLookupNote({ comboData }: ComboLookupNoteProps) {
  const uncheckedNote = useUncheckedComboFloorNote();
  if (comboData === undefined || comboData.kind === "found") return null;
  return (
    <p className="text-xs text-[var(--text-secondary)]">
      {uncheckedNote(notCheckedComboReason(comboData.kind))}
    </p>
  );
}
