"use client";
/**
 * The decks of one precon line, side by side (I-106 slice 2).
 *
 * Signed-out visitors read all of it. The server renders the whole comparison;
 * the browser adds the row filter, the focused deck and the retry of a row
 * that failed. It shows what the read model holds and computes no figure: no
 * power score, no ranking (requirement 1.2).
 *
 * The table and the phone's cards both stand in the server's HTML and CSS
 * shows one, so neither waits for JavaScript to know the screen's width.
 *
 * @module precon/PreconComparisonView
 */
import { useRef } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { ComparisonRow, PreconColumn } from "@/lib/deck/precon-comparison";
import type { LineComparison } from "@/lib/precon/line-comparison";
import { CALENDAR_DAY } from "./calendar-day";
import type { PreconComparisonLayoutProps } from "./comparison-layout";
import { PreconComparisonCards } from "./PreconComparisonCards";
import { PreconComparisonTable } from "./PreconComparisonTable";
import type { PreconDeckHeadProps } from "./PreconDeckHead";
import { PreconRowFilter } from "./PreconRowFilter";
import { type RetryState, useLineComparison } from "./use-line-comparison";

interface PreconComparisonViewProps {
  /** The comparison as the server read it. */
  readonly line: LineComparison;
}

/** The comparison page's content. */
export function PreconComparisonView({ line }: PreconComparisonViewProps) {
  const t = useTranslations("precon.comparison");
  const format = useFormatter();
  const titleRef = useRef<HTMLHeadingElement>(null);
  const state = useLineComparison(line);
  const { decks, line: code } = state.line.comparison;
  const lineName = state.line.setName ?? code.toUpperCase();
  const hasChoice = decks.length > 1;

  const headOf = (deck: PreconColumn): PreconDeckHeadProps => {
    const isFocused = deck.id === state.focusedId;
    return {
      deck,
      face: state.line.faces[deck.id],
      loadsFirst: deck.id === decks[0]?.id,
      isFocused,
      onToggleFocus: hasChoice
        ? () => state.focusDeck(isFocused ? null : deck.id)
        : undefined,
    };
  };
  const layout: PreconComparisonLayoutProps = {
    state,
    caption: t("caption", {
      count: decks.length,
      line: lineName,
      date: format.dateTime(new Date(state.line.listsReadOn), CALENDAR_DAY),
    }),
    headOf,
    // The pressed button goes away with the failure, so the title takes the focus.
    onRetry: () =>
      void state.retry().then((cleared) => {
        if (cleared) titleRef.current?.focus();
      }),
  };

  return (
    <main id="main-content" className="mx-auto w-full max-w-7xl px-4 py-8">
      <Link
        href="/precons"
        className={cn(
          "inline-flex items-center text-sm text-[var(--accent-text)] underline underline-offset-2",
          TOUCH_MIN_HEIGHT
        )}
      >
        {t("back")}
      </Link>
      <h1
        ref={titleRef}
        tabIndex={-1}
        className="mt-2 text-2xl font-semibold text-[var(--text-primary)]"
      >
        {t("title", { line: lineName })}
      </h1>
      <p className="mt-2 max-w-3xl text-sm text-[var(--text-secondary)]">
        {t("intro")}
      </p>
      <ComingRows rows={state.line.comparison.rows} />
      {!hasChoice && (
        <p className="mt-2 text-sm text-[var(--text-primary)]">
          {t("oneDeck")}
        </p>
      )}
      <PreconRowFilter
        hiddenRows={state.hiddenRows}
        onToggle={state.toggleRow}
      />
      <RetryStatus retryState={state.retryState} />
      {state.rows.length === 0 && (
        <p className="mt-4 text-sm text-[var(--text-primary)]">
          {t("allRowsHidden")}
        </p>
      )}
      <PreconComparisonTable {...layout} />
      <PreconComparisonCards {...layout} />
    </main>
  );
}

/** Names the rows no deck has a value for yet, so a thin table reads as unfinished, not empty. */
function ComingRows({ rows }: { readonly rows: readonly ComparisonRow[] }) {
  const t = useTranslations("precon.comparison");
  const format = useFormatter();
  const coming = rows.filter((row) =>
    row.cells.every((cell) => cell.label === "notComputedYet")
  );
  if (coming.length === 0) return null;
  return (
    <p className="mt-2 max-w-3xl text-sm text-[var(--text-secondary)]">
      {t("comingRows", {
        rows: format.list(coming.map(({ row }) => t(`row.${row}`))),
      })}
    </p>
  );
}

/** Says how the last retry ended; always in the page, so a screen reader hears the change. */
function RetryStatus({ retryState }: { readonly retryState: RetryState }) {
  const t = useTranslations("precon.comparison");
  const messages = {
    idle: null,
    loading: t("retrying"),
    failed: t("retryFailed"),
    done: t("retryDone"),
  } as const satisfies Readonly<Record<RetryState, string | null>>;
  return (
    <output className="mt-2 block text-sm text-[var(--text-primary)]">
      {messages[retryState]}
    </output>
  );
}
