"use client";
/**
 * One heading of the Text view, and the list of its cards.
 *
 * Deck building (ui), loaded with `TextView`. A group folds here as in the other
 * views, from the same stored folds; the command zone, the companion and the
 * Sideboard do not.
 *
 * @module deck/TextViewSection
 */
import { ChevronDown, ChevronRight } from "lucide-react";
import { ManaCostDisplay } from "@/components/card/ManaSymbol";
import { useShownFold } from "@/components/deck/DeckCardGroup";
import { GroupPriceSubtotal } from "@/components/deck/GroupPriceSubtotal";
import type {
  TextLine,
  TextSection,
} from "@/components/deck/use-text-sections";
import { cn } from "@/components/ui/utils";
import type { CardGroup } from "@/lib/deck/sort";

interface SectionProps {
  readonly section: TextSection;
}

interface FoldingSectionProps extends SectionProps {
  readonly deckId: string;
  readonly group: CardGroup;
}

const SECTION_CLASS = "mb-5 break-inside-avoid-column";
const HEADING_CLASS =
  "flex w-full items-baseline gap-2 border-b border-[var(--line)] py-1 text-left text-xs font-medium text-[var(--text-primary)]";

/** One card: its copies, its name and the details asked for. */
function Line({ line }: { readonly line: TextLine }) {
  const { quantity, name, manaCost, costInWords, price } = line;
  return (
    // `relative` holds the words for screen readers, so they never widen the page.
    <li className="relative flex items-baseline gap-2 py-0.5 text-[0.8125rem] text-[var(--text-primary)]">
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

function Lines({ section }: SectionProps) {
  return (
    <ul className="pt-1">
      {section.lines.map((line) => (
        <Line key={line.id} line={line} />
      ))}
    </ul>
  );
}

/** The heading's words: its title, its count and its price. */
function HeadingText({ section }: SectionProps) {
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

function FoldingSection({ deckId, group, section }: FoldingSectionProps) {
  const { folded, toggle } = useShownFold(deckId, group);
  const Chevron = folded ? ChevronRight : ChevronDown;
  return (
    <section className={SECTION_CLASS}>
      <h2>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={!folded}
          className={cn(
            HEADING_CLASS,
            "items-center outline-offset-[-2px] transition-colors hover:bg-[var(--surface-hover)] [@media(pointer:coarse)]:min-h-11"
          )}
        >
          <Chevron
            className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]"
            aria-hidden="true"
          />
          <HeadingText section={section} />
        </button>
      </h2>
      {!folded && <Lines section={section} />}
    </section>
  );
}

/** The section, kept whole in its column where it fits. */
export function TextViewSection({
  deckId,
  section,
}: SectionProps & { readonly deckId: string }) {
  if (section.foldable) {
    return (
      <FoldingSection
        deckId={deckId}
        group={section.foldable}
        section={section}
      />
    );
  }
  return (
    <section className={SECTION_CLASS}>
      <h2 className={HEADING_CLASS}>
        <HeadingText section={section} />
      </h2>
      <Lines section={section} />
    </section>
  );
}
