"use client";
/**
 * The Text view of the deck (I-37 requirement 2.6): every card's name in
 * columns, under the headings the other views have, to read, copy and print.
 *
 * Deck building (ui), loaded on demand by `TextViewSlot`. It is read-only: no
 * card is dragged, ticked or changed from it. `deck-text` decides what it holds,
 * the command zone and the Sideboard included; the groups, their order, their
 * folds and what the filter leaves of them are the editor's. A folded group
 * hides its cards on screen only: the copy and the printed page keep them, and
 * the view says so.
 *
 * @module deck/TextView
 */
import { useTranslations } from "next-intl";
import { useLocalizedDeckLookup } from "@/components/card/LocalizedDeckTextContext";
import { DeckTextPrint } from "@/components/deck/DeckTextPrint";
import { TextViewActions } from "@/components/deck/TextViewActions";
import { TextViewSection } from "@/components/deck/TextViewSection";
import { useTextSections } from "@/components/deck/use-text-sections";
import { copiesOf } from "@/lib/deck/counted-copies";
import { countDeckCards } from "@/lib/deck/deck-size";
import {
  deckText,
  deckTextToCopy,
  type DeckTextPart,
} from "@/lib/deck/deck-text";
import type { DeckCardMatcher } from "@/lib/deck/deck-view-filter";
import { getFormatConfig } from "@/lib/deck/formats";
import type { CardGroup } from "@/lib/deck/sort";
import { useDeckStore } from "@/lib/deck/store";
import type { Deck } from "@/lib/deck/types";
import {
  isGroupFolded,
  useDeckViewPreferencesStore,
} from "@/lib/ui/deck-view-preferences";

/** What the editor hands to the view. */
export interface TextViewProps {
  readonly deck: Deck;
  /** The main deck's groups on screen, as the filter leaves them. */
  readonly cardGroups: readonly CardGroup[];
  /** The in-deck filter's test, while it is on. */
  readonly matches?: DeckCardMatcher;
}

/** The headings the deck's own count leaves out (CR 702.139a, CR 100.4a). */
const OUTSIDE_THE_COUNT: ReadonlySet<DeckTextPart["kind"]> = new Set([
  "companion",
  "sideboard",
]);

/**
 * How many cards the text holds: "100 cards" or, under the filter, "12 of 100
 * cards". It counts what the editor's own count does, the main deck and its
 * commanders; the companion's and the Sideboard's headings give theirs.
 */
function useCardCount({ deck, matches }: TextViewProps) {
  const t = useTranslations("builder.textView");
  const total = countDeckCards(deck);
  return (parts: readonly DeckTextPart[]): string => {
    if (!matches) return t("count", { total });
    const shown = parts
      .filter(({ kind }) => !OUTSIDE_THE_COUNT.has(kind))
      .reduce((copies, { group }) => copies + copiesOf(group.cards), 0);
    return t("filteredCount", { shown, total });
  };
}

/** What the copy and the print hold that the names on screen do not show. */
function useNotes({ deck, cardGroups, matches }: TextViewProps) {
  const t = useTranslations("builder.textView");
  const translationOf = useLocalizedDeckLookup();
  const hasFoldedGroup = useDeckViewPreferencesStore((state) =>
    cardGroups.some(
      ({ key, allCards }) => !allCards && isGroupFolded(state, deck.id, key)
    )
  );
  return (parts: readonly DeckTextPart[]): string => {
    const isTranslated = parts.some(({ group }) =>
      group.cards.some(
        ({ name }) => (translationOf(name)?.name ?? name) !== name
      )
    );
    return [
      matches && t("filtered"),
      hasFoldedGroup && t("folded"),
      isTranslated && t("englishNames"),
    ]
      .filter(Boolean)
      .join(" ");
  };
}

/** The whole deck in columns of names, with its copy and its printed page. */
export function TextView(props: TextViewProps) {
  const { deck, cardGroups, matches } = props;
  const t = useTranslations("builder");
  const sortField = useDeckStore((state) => state.sortField);
  const sortDirection = useDeckStore((state) => state.sortDirection);
  const countOf = useCardCount(props);
  const notesOn = useNotes(props);
  const parts = deckText({
    deck,
    groups: cardGroups,
    matches,
    sort: { sortField, sortDirection },
  });
  const sections = useTextSections(parts);
  if (sections.length === 0 && !matches) {
    return (
      <p className="flex h-32 items-center justify-center text-sm text-[var(--text-secondary)]">
        {t("noCardsYet")}
      </p>
    );
  }

  const count = countOf(parts);
  const notes = notesOn(parts);
  return (
    <section aria-label={t("viewMode.textView")} className="space-y-3">
      <TextViewActions
        text={deckTextToCopy(deck, parts)}
        isEmpty={sections.length === 0}
      />
      <p className="text-xs text-[var(--text-secondary)]">
        <span className="text-[var(--text-primary)] tabular-nums">{count}</span>
        {notes && ` · ${notes}`}
      </p>
      <div className="columns-[13rem] gap-x-8">
        {sections.map((section) => (
          <TextViewSection
            key={section.id}
            deckId={deck.id}
            section={section}
          />
        ))}
      </div>
      <DeckTextPrint
        deckName={deck.name}
        summary={`${getFormatConfig(deck.format).label} · ${count}`}
        sections={sections}
      />
    </section>
  );
}
