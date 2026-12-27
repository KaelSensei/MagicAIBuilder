"use client";
/**
 * How the printings of a copied deck or package were chosen under the player's rule: the add
 * summary, with the cards that kept their source's printing and why (I-57 requirement 3.5).
 *
 * Deck building (ui). Mount it before the copy: its live region then reads the summary aloud.
 *
 * @module deck/CopiedPrintingsNote
 */
import { useTranslations } from "next-intl";
import type { CopiedPrintingsSummary } from "@/lib/deck/copied-printings";
import { AddedPrintingsNote } from "./AddedPrintingsNote";
import type { CopyOrigin } from "./CopiedPrintingsChoice";
import { UndecidedCards } from "./PrintingReviewNotes";

interface CopiedPrintingsNoteProps {
  readonly origin: CopyOrigin;
  /** Nothing shows without it. */
  readonly summary: CopiedPrintingsSummary | null;
}

/** The summary; empty for a copy made without a rule. */
export function CopiedPrintingsNote({
  origin,
  summary,
}: CopiedPrintingsNoteProps) {
  const t = useTranslations("deck.copiedPrintings");
  return (
    <AddedPrintingsNote
      printings={summary?.added}
      sourceLine={(count) => t(`kept.${origin}`, { count })}
    >
      {summary && summary.undecided.length > 0 && (
        <div className="mt-1 max-h-32 space-y-1 overflow-y-auto break-words">
          <UndecidedCards undecided={summary.undecided} />
        </div>
      )}
    </AddedPrintingsNote>
  );
}
