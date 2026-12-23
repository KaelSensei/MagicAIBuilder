"use client";
/**
 * The figures of the statistics that show their cards in the deck when pressed
 * (I-37 requirements 10.2 and 10.3).
 *
 * Deck building (ui). A figure is pressable only where the deck's filter reads
 * the same rule as the count, so that the filter keeps as many cards as the
 * figure says; the caller names that filter. Outside the builder, on a shared
 * deck's page, there is no deck to filter and each figure stays plain text.
 *
 * @module deck/ShowInDeck
 */
import { createContext, useContext, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import type { DeckViewFilter } from "@/lib/deck/deck-view-filter";

/** Shows the main deck's cards that have these values, and no other. */
export type ShowInDeck = (filter: Partial<DeckViewFilter>) => void;

/** How the page shows a figure's cards in its deck; null where it cannot. */
export const ShowInDeckContext = createContext<ShowInDeck | null>(null);

/** Underlines words inside a figure, on an element of their own, where it can be pressed. */
export const PRESSABLE_WORDS_CLASS =
  "in-[button]:underline decoration-dotted underline-offset-2";

/** What a press on either button needs. */
interface FigureFilter {
  /** The filter that keeps the cards the figure counts. */
  readonly filter: Partial<DeckViewFilter>;
}

interface DeckFigureProps extends FigureFilter {
  /** The cards the figure counts; with none there is nothing to show. */
  readonly count: number;
  readonly className?: string;
  /** What the figure says, phrasing content only: it can sit in a button. */
  readonly children: ReactNode;
}

/** A figure, pressable where the page can show its cards. */
export function DeckFigure({
  count,
  filter,
  className,
  children,
}: DeckFigureProps) {
  const showInDeck = useContext(ShowInDeckContext);
  if (!showInDeck || count === 0) {
    return <span className={className}>{children}</span>;
  }
  return (
    <button
      type="button"
      onClick={() => showInDeck(filter)}
      className={cn(
        "relative min-h-6 rounded-[var(--radius-control)] text-left transition-colors hover:bg-[var(--surface-hover)] [@media(pointer:coarse)]:min-h-11",
        className
      )}
    >
      <FigurePrefix />
      {children}
    </button>
  );
}

/** Tells a screen reader what a press on the figure does, before the figure. */
function FigurePrefix() {
  const t = useTranslations("builder.showInDeck");
  return <span className="sr-only">{t("figure")} </span>;
}

/** Shows in the deck the cards a list beside it names. */
export function ShowInDeckButton({ filter }: FigureFilter) {
  const showInDeck = useContext(ShowInDeckContext);
  if (!showInDeck) return null;
  return <ShowListButton onPress={() => showInDeck(filter)} />;
}

/** The button itself, apart so that only the builder reads its words. */
function ShowListButton({ onPress }: { readonly onPress: () => void }) {
  const t = useTranslations("builder.showInDeck");
  return (
    <button
      type="button"
      onClick={onPress}
      className="mb-2 min-h-6 text-left text-[var(--accent-text)] underline underline-offset-2 hover:text-[var(--text-primary)] [@media(pointer:coarse)]:min-h-11"
    >
      {t("list")}
    </button>
  );
}
