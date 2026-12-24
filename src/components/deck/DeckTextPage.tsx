"use client";
/**
 * The page of a deck's text: its controls, what it counts, its sections in
 * columns and the sheet it prints (I-37 requirements 2.6 and 2.8).
 *
 * Deck building (ui), loaded with the builder's `TextView` and with the
 * `ReaderTextView` of a deck someone else built. Nothing here changes a deck,
 * and nothing here may import what does: the public pages load it.
 *
 * @module deck/DeckTextPage
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { DeckTextPrint } from "@/components/deck/DeckTextPrint";
import { TextViewActions } from "@/components/deck/TextViewActions";
import type { TextSection } from "@/components/deck/use-text-sections";
import { getFormatConfig, type DeckFormat } from "@/lib/deck/formats";

interface DeckTextPageProps {
  readonly deckName: string;
  readonly format: DeckFormat;
  /** How many cards the text holds, in words. */
  readonly count: string;
  /** What the copy and the print hold that the screen does not show; may be empty. */
  readonly notes: string;
  /** The list to copy. */
  readonly text: string;
  /** Whether the reader may ask for the prices. */
  readonly hasPrices?: boolean;
  readonly sections: readonly TextSection[];
  /** Draws one section; the caller gives it its key. */
  readonly renderSection: (section: TextSection) => ReactNode;
}

/** The deck in columns of names, with its copy and its printed page. */
export function DeckTextPage({
  deckName,
  format,
  count,
  notes,
  text,
  hasPrices,
  sections,
  renderSection,
}: DeckTextPageProps) {
  const t = useTranslations("builder.viewMode");
  return (
    <section aria-label={t("textView")} className="space-y-3">
      <TextViewActions
        text={text}
        isEmpty={sections.length === 0}
        hasPrices={hasPrices}
      />
      <p className="text-xs text-[var(--text-secondary)]">
        <span className="text-[var(--text-primary)] tabular-nums">{count}</span>
        {notes && ` · ${notes}`}
      </p>
      <div className="columns-[13rem] gap-x-8">
        {sections.map(renderSection)}
      </div>
      <DeckTextPrint
        deckName={deckName}
        summary={`${getFormatConfig(format).label} · ${count}`}
        sections={sections}
      />
    </section>
  );
}
