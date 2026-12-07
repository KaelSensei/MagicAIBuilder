"use client";
/**
 * The Cockatrice row's choices (I-50 requirement 3.1 and the Destinations
 * table): add the deck description to the `.cod` file's comments, and the
 * Considering cards to its maybeboard. Both start unticked, so the file is
 * the one the dialog has always offered until the player adds something.
 * A choice shows only when the deck has something to add: a description
 * that is not blank, or at least one Considering card.
 *
 * Deck interchange, UI. Not responsible for writing the file
 * (`cockatriceExport`) or for which target reads the options (the dialog
 * passes them to Cockatrice alone).
 *
 * @module components/deck/ExportCockatriceOptions
 */
import { useTranslations } from "next-intl";
import type { ExportOptions } from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";

interface ExportCockatriceOptionsProps {
  /** The deck the dialog exports; its description and Considering cards decide which choices show. */
  readonly deck: Deck;
  /** The target's display name, "Cockatrice". */
  readonly format: string;
  /** The choices ticked so far. */
  readonly options: ExportOptions;
  /** Called with every choice once the player ticks or unticks one. */
  readonly onChange: (options: ExportOptions) => void;
}

interface OptionBoxProps {
  readonly label: string;
  readonly checked: boolean;
  readonly onChange: (checked: boolean) => void;
}

/**
 * One choice: a checkbox named by its visible label. The whole label is the
 * target, at least 24 px tall (WCAG 2.2 SC 2.5.8), as the I-04 fixes size
 * the dialog's other controls.
 */
function OptionBox({ label, checked, onChange }: OptionBoxProps) {
  return (
    <label className="flex min-h-6 items-center gap-2 text-xs text-[var(--text-secondary)]">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="h-4 w-4 shrink-0 accent-purple-600"
      />
      {label}
    </label>
  );
}

/** The Cockatrice choices the deck has a use for; nothing when it has none. */
export function ExportCockatriceOptions({
  deck,
  format,
  options,
  onChange,
}: ExportCockatriceOptionsProps) {
  const t = useTranslations("deck.export.cockatrice");
  const hasDescription = deck.description.trim() !== "";
  const hasConsidering = deck.cards.some((card) => card.zone === "maybeboard");
  if (!hasDescription && !hasConsidering) return null;
  return (
    <div className="mt-1 space-y-1">
      {hasDescription ? (
        <OptionBox
          label={t("includeDescription", { format })}
          checked={options.includeDescription}
          onChange={(includeDescription) =>
            onChange({ ...options, includeDescription })
          }
        />
      ) : null}
      {hasConsidering ? (
        <OptionBox
          label={t("includeConsidering", { format })}
          checked={options.includeConsidering}
          onChange={(includeConsidering) =>
            onChange({ ...options, includeConsidering })
          }
        />
      ) : null}
    </div>
  );
}
