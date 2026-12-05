"use client";
/**
 * The export dialog's one line about card names (I-50 requirement 2.1): it
 * says the names are being checked while the export context loads, then,
 * when the context has no layout for a card whose name joins several faces,
 * that the names could not be checked for this export.
 *
 * Deck interchange, UI. A live status region of fixed height, so the dialog
 * does not move when the check ends. Not responsible for reading the context
 * (`useExportContext`) or for spelling the names (`exportName`).
 *
 * @module components/deck/ExportNameCheck
 */
import { useTranslations } from "next-intl";
import { uncheckedNames } from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import type { ExportContextState } from "@/hooks/useExportContext";

interface ExportNameCheckProps {
  /** The deck the dialog exports. */
  readonly deck: Deck;
  /** Whether its export context is known, and the context once it is. */
  readonly state: ExportContextState;
}

/** The catalog key of the line to show, or null when every name was checked. */
function nameCheckKey(
  deck: Deck,
  state: ExportContextState
): "checking" | "unchecked" | null {
  if (state.status === "loading") return "checking";
  return uncheckedNames(deck, state.context).length > 0 ? "unchecked" : null;
}

/** The dialog's card-name status line, empty once every name was checked. */
export function ExportNameCheck({ deck, state }: ExportNameCheckProps) {
  const t = useTranslations("deck.export.names");
  const key = nameCheckKey(deck, state);
  return (
    <output className="block min-h-4 text-xs text-[var(--text-secondary)]">
      {key === null ? null : t(key)}
    </output>
  );
}
