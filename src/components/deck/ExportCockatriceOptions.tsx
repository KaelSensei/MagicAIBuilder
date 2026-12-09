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
import { ExportOptionBox } from "./ExportOptionBox";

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
        <ExportOptionBox
          label={t("includeDescription", { format })}
          checked={options.includeDescription}
          onChange={(includeDescription) =>
            onChange({ ...options, includeDescription })
          }
        />
      ) : null}
      {hasConsidering ? (
        <ExportOptionBox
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
