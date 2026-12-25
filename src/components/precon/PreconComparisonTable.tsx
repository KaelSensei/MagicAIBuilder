"use client";
/**
 * The comparison on a wide screen: a captioned table, one column per deck and
 * one row per fact (I-106 AC-106-06).
 *
 * @module precon/PreconComparisonTable
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { PreconComparisonCell } from "./PreconComparisonCell";
import type { PreconComparisonLayoutProps } from "./comparison-layout";
import { PreconDeckHead } from "./PreconDeckHead";
import { PreconRowRetry } from "./PreconRowRetry";
import { isFailedRow } from "./use-line-comparison";

/** The table; hidden below the `md` width, where the cards replace it. */
export function PreconComparisonTable({
  state,
  caption,
  headOf,
  onRetry,
}: PreconComparisonLayoutProps) {
  const t = useTranslations("precon.comparison");
  const captionId = useId();
  const isLoading = state.retryState === "loading";
  return (
    <section
      aria-labelledby={captionId}
      // The box scrolls when a line has many decks, so the keyboard must reach it (axe rule
      // scrollable-region-focusable,
      // https://dequeuniversity.com/rules/axe/4.10/scrollable-region-focusable).
      tabIndex={0}
      className="mt-6 hidden overflow-x-auto rounded-lg border border-[var(--line)] bg-[var(--surface)] md:block"
    >
      <table
        aria-busy={isLoading}
        className="w-full border-collapse text-left align-top text-sm"
      >
        <caption
          id={captionId}
          className="p-3 text-left text-sm text-[var(--text-secondary)]"
        >
          {caption}
        </caption>
        <thead>
          <tr className="border-t border-[var(--line)]">
            <th
              scope="col"
              className="w-40 p-3 align-bottom font-medium text-[var(--text-secondary)]"
            >
              {t("fact")}
            </th>
            {state.decks.map((deck) => (
              <th
                key={deck.id}
                scope="col"
                className="min-w-44 p-3 align-top font-normal"
              >
                <PreconDeckHead {...headOf(deck)} />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {state.rows.map((row) => (
            <tr key={row.row} className="border-t border-[var(--line)]">
              <th
                scope="row"
                className="w-40 p-3 align-top font-medium text-[var(--text-primary)]"
              >
                {t(`row.${row.row}`)}
                {isFailedRow(row) && (
                  <div>
                    <PreconRowRetry
                      row={row.row}
                      isLoading={isLoading}
                      onRetry={onRetry}
                    />
                  </div>
                )}
              </th>
              {state.decks.map((deck) => (
                <td key={deck.id} className="p-3 align-top">
                  <PreconComparisonCell row={row} deckId={deck.id} />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
