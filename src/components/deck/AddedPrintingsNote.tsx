"use client";
/**
 * How the printings of a list that just joined a deck were chosen, for a player with a printing
 * rule or pins: under an import's result and under the wizard's finished deck (I-57 requirement 3.5).
 *
 * Deck building (ui). The live region is always in the page, so a screen reader hears the summary
 * when it arrives. Not responsible for: the counts (`lib/deck/added-printings.ts`), or whether the
 * player has a rule.
 *
 * @module components/deck/AddedPrintingsNote
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import type { AddedPrintings } from "@/lib/deck/added-printings";

/**
 * The reasons a list can give, in the order of I-57 requirement 2.1. `fallback` and `legacy`, the
 * cards the rule could not serve, are named.
 */
const LISTED_SOURCES = [
  "source",
  "pin",
  "owned",
  "rule",
  "fallback",
  "legacy",
] as const;

interface AddedPrintingsNoteProps {
  /** Nothing shows without it. */
  readonly printings: AddedPrintings | null | undefined;
  /** The line of the cards in the printing their source names; "your list" unless the caller says. */
  readonly sourceLine?: (count: number) => string;
  /** What else the summary says, under its lines. */
  readonly children?: ReactNode;
}

/** One line for each reason, with its number of cards. */
export function AddedPrintingsNote({
  printings,
  sourceLine,
  children,
}: AddedPrintingsNoteProps) {
  const t = useTranslations("deck.import.addedPrintings");
  return (
    // Empty, it leaves its column, so it adds no gap there.
    <div aria-live="polite" className="text-sm empty:sr-only">
      {printings && printings.size > 0 && (
        <div className="text-[var(--text-secondary)]">
          <p className="font-medium text-[var(--text-primary)]">{t("title")}</p>
          <ul className="max-h-32 list-inside list-disc overflow-y-auto break-words">
            {LISTED_SOURCES.map((source) => {
              const from = printings.get(source);
              return (
                from && (
                  <li key={source}>
                    {source === "source" && sourceLine
                      ? sourceLine(from.copies)
                      : t(source, {
                          count: from.copies,
                          names: from.names.join(", "),
                        })}
                  </li>
                )
              );
            })}
          </ul>
          {children}
        </div>
      )}
    </div>
  );
}
