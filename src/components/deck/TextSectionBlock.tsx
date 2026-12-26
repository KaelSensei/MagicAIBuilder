"use client";
/**
 * One heading of a deck's text and the list of its cards, as anyone reads them.
 *
 * Deck building (ui), loaded with the builder's `TextView`, whose groups also
 * fold (`TextViewSection`), and with the `ReaderTextView` of a deck someone else
 * built.
 *
 * @module deck/TextSectionBlock
 */
import { ManaCostDisplay } from "@/components/card/ManaSymbol";
import { GroupPriceSubtotal } from "@/components/deck/GroupPriceSubtotal";
import type {
  TextLine,
  TextSection,
} from "@/components/deck/use-text-sections";

interface SectionProps {
  readonly section: TextSection;
}

/** A section, kept whole in its column where it fits. */
export const SECTION_CLASS = "mb-5 break-inside-avoid-column";
/** The line of a heading, whether it folds or not. */
export const HEADING_CLASS =
  "flex w-full items-baseline gap-2 border-b border-[var(--line)] py-1 text-left text-xs font-medium text-[var(--text-primary)]";

/** One card: its copies, its name and the details asked for. */
function Line({ line }: { readonly line: TextLine }) {
  const { id, quantity, name, manaCost, costInWords, price } = line;
  return (
    // `relative` holds the words for screen readers, so they never widen the page.
    <li
      data-deck-card={id}
      className="relative flex items-baseline gap-2 py-0.5 text-[0.8125rem] text-[var(--text-primary)]"
    >
      <span className="min-w-4 shrink-0 text-right text-[var(--text-secondary)] tabular-nums">
        {quantity}
      </span>{" "}
      <span className="min-w-0 flex-1 wrap-anywhere">{name}</span>{" "}
      {manaCost && (
        // The symbols have no baseline: they stand in the middle of the first line.
        <span className="shrink-0 self-start pt-[0.1875rem]">
          <span aria-hidden="true" className="flex">
            <ManaCostDisplay manaCost={manaCost} />
          </span>
          <span className="sr-only">{costInWords}</span>
        </span>
      )}{" "}
      {price && (
        <span className="shrink-0 text-xs text-[var(--text-secondary)] tabular-nums">
          {price}
        </span>
      )}
    </li>
  );
}

/** The cards of a section. */
export function Lines({ section }: SectionProps) {
  return (
    <ul className="pt-1">
      {section.lines.map((line) => (
        <Line key={line.id} line={line} />
      ))}
    </ul>
  );
}

/** The heading's words: its title, its count and its price. */
export function HeadingText({ section }: SectionProps) {
  const { title, count, pricedCards } = section;
  return (
    <>
      <span className="min-w-0 flex-1">{title}</span>{" "}
      <span className="font-normal text-[var(--text-secondary)] tabular-nums">
        {count} {pricedCards && <GroupPriceSubtotal cards={pricedCards} />}
      </span>
    </>
  );
}

/** The section: its heading, then its cards. */
export function TextSectionBlock({ section }: SectionProps) {
  return (
    <section className={SECTION_CLASS}>
      <h2 className={HEADING_CLASS}>
        <HeadingText section={section} />
      </h2>
      <Lines section={section} />
    </section>
  );
}
