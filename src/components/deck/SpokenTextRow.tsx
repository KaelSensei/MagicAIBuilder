"use client";
/**
 * The export dialog's row for a screen reader: download the deck as a page
 * made to be heard, with its headings by zone, costs in words and rules text
 * (I-24 slice 3).
 *
 * Deck interchange, UI. The line under the button says which language the
 * rules text is in before the player downloads it. Not responsible for
 * building the page (`spokenTextExport`) or for offering the row
 * (`export-offer.ts`).
 *
 * @module components/deck/SpokenTextRow
 */
import { useId, useMemo } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Download } from "lucide-react";
import { spokenTextExport, type SpokenTextLabels } from "@/lib/deck/export";
import type { Deck } from "@/lib/deck/types";
import { downloadTextFile } from "@/lib/download-text-file";
import { useSymbolWords } from "@/hooks/useManaCostWords";
import { Button } from "@/components/ui/Button";
import { ExportNotices } from "./ExportNotices";

interface SpokenTextRowProps {
  /** The deck to write; it is not changed. */
  readonly deck: Deck;
}

/** The page's labels from the `deck.export` catalogue, in the player's language. */
function useSpokenTextLabels(): SpokenTextLabels {
  const t = useTranslations("deck.export");
  const lang = useLocale();
  const symbols = useSymbolWords();
  return useMemo(
    () => ({
      lang,
      title: t("spokenText.title"),
      format: (name) => t("spokenText.format", { name }),
      languages: t("spokenText.languages"),
      empty: t("spokenText.empty"),
      zones: {
        commander: t("registrationSheet.commander"),
        oathbreaker: t("registrationSheet.oathbreaker"),
        companion: t("registrationSheet.companion"),
        mainDeck: t("registrationSheet.mainDeck"),
        sideboard: t("registrationSheet.sideboard"),
        considering: t("notices.zone.maybeboard"),
      },
      zone: (name, count) => t("spokenText.zone", { name, count }),
      copies: (count) => t("spokenText.copies", { count }),
      cost: (words) => t("spokenText.cost", { words }),
      stats: (power, toughness) => t("spokenText.stats", { power, toughness }),
      missingText: t("spokenText.missingText"),
      missingCost: t("spokenText.missingCost"),
      missingStats: t("spokenText.missingStats"),
      symbols,
    }),
    [t, lang, symbols]
  );
}

/** One row: the download, what the page holds, and its notices. */
export function SpokenTextRow({ deck }: SpokenTextRowProps) {
  const t = useTranslations("deck.export.spokenText");
  const labels = useSpokenTextLabels();
  const descriptionId = useId();
  const page = useMemo(() => spokenTextExport(deck, labels), [deck, labels]);
  return (
    <div>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() =>
          downloadTextFile(page.content, page.fileName, page.mimeType)
        }
        aria-describedby={descriptionId}
        className="w-full justify-start"
      >
        <Download className="w-3.5 h-3.5 text-[var(--text-secondary)] shrink-0" />
        {t("download")}
      </Button>
      <p
        id={descriptionId}
        className="mt-1 text-xs text-[var(--text-secondary)]"
      >
        {t("description")}
      </p>
      <ExportNotices format={t("row")} notices={page.notices} />
    </div>
  );
}
