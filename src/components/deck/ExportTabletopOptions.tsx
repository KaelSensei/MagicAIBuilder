"use client";
/**
 * The Tabletop Simulator row's own lines (I-50 requirements 4.6 and 4.8):
 * where the downloaded file goes, and the choice to add the sideboard and the
 * Considering cards, each in a pile apart from the library. Both choices start
 * unticked, and each shows only when the deck has a card it would add.
 *
 * Deck interchange, UI. Not responsible for writing the file
 * (`tabletopSimulatorExport`) or for which cards the sideboard adds
 * (`sideboardApartFromCompanion`).
 *
 * @module components/deck/ExportTabletopOptions
 */
import { useTranslations } from "next-intl";
import {
  sideboardApartFromCompanion,
  type ExportOptions,
} from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import { ExportOptionBox } from "./ExportOptionBox";

interface ExportTabletopOptionsProps {
  /** The deck the dialog exports; its cards outside the main deck decide which choices show. */
  readonly deck: Deck;
  /** The target's display name, "Tabletop Simulator". */
  readonly format: string;
  /** The choices ticked so far. */
  readonly options: ExportOptions;
  /** Called with every choice once the player ticks or unticks one. */
  readonly onChange: (options: ExportOptions) => void;
}

/** Where the file goes, then the choices the deck has a use for. */
export function ExportTabletopOptions({
  deck,
  format,
  options,
  onChange,
}: ExportTabletopOptionsProps) {
  const t = useTranslations("deck.export.tts");
  const hasSideboard = sideboardApartFromCompanion(deck).length > 0;
  const hasConsidering = deck.cards.some((card) => card.zone === "maybeboard");
  return (
    <div className="mt-1 space-y-1">
      <p className="text-xs text-[var(--text-secondary)]">
        {t("where", { format })}
      </p>
      {hasSideboard ? (
        <ExportOptionBox
          label={t("includeSideboard", { format })}
          checked={options.includeSideboard}
          onChange={(includeSideboard) =>
            onChange({ ...options, includeSideboard })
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
