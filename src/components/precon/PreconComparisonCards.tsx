"use client";
/**
 * The comparison on a phone: one card per deck, with the table's rows in the
 * table's order (I-106 "Accessibility and layout").
 *
 * @module precon/PreconComparisonCards
 */
import { useTranslations } from "next-intl";
import { PreconComparisonCell } from "./PreconComparisonCell";
import type { PreconComparisonLayoutProps } from "./comparison-layout";
import { PreconDeckHead } from "./PreconDeckHead";
import { PreconRowRetry } from "./PreconRowRetry";
import { isFailedRow } from "./use-line-comparison";

/** The cards; hidden from the `md` width up, where the table replaces them. */
export function PreconComparisonCards({
  state,
  caption,
  headOf,
  onRetry,
}: PreconComparisonLayoutProps) {
  const t = useTranslations("precon.comparison");
  const isLoading = state.retryState === "loading";
  return (
    <div className="mt-6 space-y-4 md:hidden" aria-busy={isLoading}>
      <p className="text-sm text-[var(--text-secondary)]">{caption}</p>
      {state.decks.map((deck) => (
        <article
          key={deck.id}
          aria-label={deck.name}
          className="rounded-lg border border-[var(--line)] bg-[var(--surface)] p-4"
        >
          <PreconDeckHead {...headOf(deck)} compact />
          <dl className="mt-3 text-sm">
            {state.rows.map((row) => (
              <div
                key={row.row}
                className="border-t border-[var(--line)] py-2.5"
              >
                <dt className="font-medium text-[var(--text-primary)]">
                  {t(`row.${row.row}`)}
                </dt>
                <dd className="mt-0.5 break-words">
                  <PreconComparisonCell row={row} deckId={deck.id} />
                  {isFailedRow(row) && (
                    <PreconRowRetry
                      row={row.row}
                      isLoading={isLoading}
                      onRetry={onRetry}
                    />
                  )}
                </dd>
              </div>
            ))}
          </dl>
        </article>
      ))}
    </div>
  );
}
