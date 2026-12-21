"use client";
/**
 * The TableCommander row's choice (I-50 requirement 3.6 and the Destinations
 * table, "Sideboard only if ticked"): add the sideboard to the table text,
 * under a `Sideboard` heading. It starts unticked, so the text is the one the
 * dialog has always offered until the player adds it, and it shows only when
 * the deck has a sideboard card the text would add.
 *
 * Deck interchange, UI. Not responsible for writing the text
 * (`tableTextExport`) or for which cards the sideboard adds
 * (`sideboardApartFromCompanion`).
 *
 * @module components/deck/ExportTableTextOptions
 */
import { useTranslations } from "next-intl";
import {
  sideboardApartFromCompanion,
  type ExportOptions,
} from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import { ExportOptionBox } from "./ExportOptionBox";

interface ExportTableTextOptionsProps {
  /** The deck the dialog exports; its sideboard decides whether the choice shows. */
  readonly deck: Deck;
  /** The target's display name, "TableCommander". */
  readonly format: string;
  /** The choices ticked so far. */
  readonly options: ExportOptions;
  /** Called with every choice once the player ticks or unticks one. */
  readonly onChange: (options: ExportOptions) => void;
}

/** The sideboard choice, or nothing for a deck with no sideboard card to add. */
export function ExportTableTextOptions({
  deck,
  format,
  options,
  onChange,
}: ExportTableTextOptionsProps) {
  const t = useTranslations("deck.export.tabletext");
  if (sideboardApartFromCompanion(deck).length === 0) return null;
  return (
    <div className="mt-1 space-y-1">
      <ExportOptionBox
        label={t("includeSideboard", { format })}
        checked={options.includeSideboard}
        onChange={(includeSideboard) =>
          onChange({ ...options, includeSideboard })
        }
      />
    </div>
  );
}
