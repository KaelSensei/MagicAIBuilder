"use client";
/**
 * The decklist lines whose printing Scryfall did not find, and which the import takes by their
 * name instead (I-62 slice 1, I-57 requirement 3.2).
 *
 * It shows in the preview, before anything is written, and stays under the import's result. The
 * live region is always in the page, so a screen reader hears the list when it arrives (I-57
 * requirement 3.5).
 *
 * @module components/deck/ImportPrintingFallbacks
 */
import { useTranslations } from "next-intl";
import { ImportNote } from "@/components/deck/ImportNote";
import { printedLineText, type PrintedLine } from "@/lib/deck/import-printings";

/**
 * Lists the lines that fell back, as the decklist writes them, or nothing when none did.
 *
 * @param lines - the lines, each once, from the decklist's lookup
 */
export function ImportPrintingFallbacks({
  lines,
}: {
  readonly lines: readonly PrintedLine[];
}) {
  const t = useTranslations("deck.import");
  return (
    // Empty, it leaves the dialog's column, so it adds no gap there.
    <div aria-live="polite" className="text-sm empty:sr-only">
      {lines.length > 0 && (
        <ImportNote>
          <p>{t("printingNotFound", { count: lines.length })}</p>
          <ul className="max-h-24 overflow-y-auto list-disc list-inside break-words">
            {lines.map(printedLineText).map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </ImportNote>
      )}
    </div>
  );
}
