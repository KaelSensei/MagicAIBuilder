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
import { useShownFold } from "@/components/deck/DeckCardGroup";
import {
  HEADING_CLASS,
  HeadingText,
  Lines,
  SECTION_CLASS,
  TextSectionBlock,
} from "@/components/deck/TextSectionBlock";
import type { TextSection } from "@/components/deck/use-text-sections";
import { cn } from "@/components/ui/utils";
import type { CardGroup } from "@/lib/deck/sort";

interface SectionProps {
  readonly section: TextSection;
}

interface FoldingSectionProps extends SectionProps {
  readonly deckId: string;
  readonly group: CardGroup;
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
  return <TextSectionBlock section={section} />;
}
