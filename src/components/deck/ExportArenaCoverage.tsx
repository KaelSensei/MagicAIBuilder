"use client";
/**
 * The MTG Arena row's coverage line (I-50 requirement 3.5): how many of the
 * cards the Arena export writes Arena has in their printings, and how many
 * could not be checked. Shown whatever the share, once the export context is
 * known (open question 6: showing the share is the honest default).
 *
 * Deck interchange, UI. Not responsible for counting (`arenaCoverage`) or
 * reading the context (`useExportContext`).
 *
 * @module components/deck/ExportArenaCoverage
 */
import { useTranslations } from "next-intl";
import { arenaCoverage } from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import type { ExportContextState } from "@/hooks/useExportContext";

interface ExportArenaCoverageProps {
  /** The deck the dialog exports. */
  readonly deck: Deck;
  /** Whether its export context is known, and the context once it is. */
  readonly state: ExportContextState;
  /** The target's display name, "MTG Arena". */
  readonly format: string;
}

/** The Arena coverage line; nothing while the export context loads. */
export function ExportArenaCoverage({
  deck,
  state,
  format,
}: ExportArenaCoverageProps) {
  const t = useTranslations("deck.export.arena");
  if (state.status === "loading") return null;
  return (
    <p className="mt-1 text-xs text-[var(--text-secondary)]">
      {t("coverage", { ...arenaCoverage(deck, state.context), format })}
    </p>
  );
}
