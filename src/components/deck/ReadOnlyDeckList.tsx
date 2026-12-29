"use client";
/**
 * A deck's cards as a reader sees them: by category in columns of text, as
 * whole cards, as stacks, or as a text to copy and print (I-37 requirement 2.8).
 *
 * Deck building (ui), shared by the public deck page and the share link's
 * page. The list reports the card under the pointer, so the page can show it
 * whole beside the list; the card view gives the same images to a reader
 * without a pointer. The stacks and the text load on demand (`reader-views`).
 * Nothing here edits a deck.
 *
 * @module deck/ReadOnlyDeckList
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useShownReaderView } from "@/hooks/useShownReaderView";
import { groupByCategory } from "@/lib/deck/category-groups";
import { isGameChangerInFormat } from "@/lib/deck/game-changer-mark";
import { GameChangerNote } from "./GameChangerMark";
import { OnDemandView } from "./OnDemandView";
import {
  ImageGroup,
  TextGroup,
  useCategoryName,
  type CardGroup,
  type ReadOnlyCard,
  type ReadOnlyDeck,
} from "./ReadOnlyCardGroups";
import { readerStacksCode, readerTextCode } from "./reader-views";
import { ReaderViewSwitch } from "./ReaderViewSwitch";
import { LIST_COLUMNS_CLASS, LIST_FILTER_CLASS } from "./deck-showcase-layout";

const ALL = "all";

interface CategoryButtonProps {
  readonly label: string;
  readonly count?: number;
  readonly pressed: boolean;
  readonly onPress: () => void;
}

/** One choice of the category filter: plain text, underlined once chosen. */
function CategoryButton({
  label,
  count,
  pressed,
  onPress,
}: CategoryButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onPress}
      className={cn(
        "flex shrink-0 items-baseline gap-1.5 border-b lg:-mb-px py-2.5 text-[0.8125rem] transition-colors",
        TOUCH_MIN_HEIGHT,
        TOUCH_MIN_WIDTH,
        pressed
          ? "border-[var(--text-primary)] text-[var(--text-primary)]"
          : "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
      )}
    >
      {label}
      {count === undefined ? null : (
        <span className="text-xs text-[var(--text-secondary)] tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
}

interface ReadOnlyDeckListProps {
  readonly deck: ReadOnlyDeck;
  /** The command zone, which the page shows beside the list; the text names it too. */
  readonly commandZone: readonly ReadOnlyCard[];
  /** Every other card of the deck. */
  readonly cards: readonly ReadOnlyCard[];
  /** Called with the card under the pointer, then `null` once it leaves. */
  readonly onPreview: (card: ReadOnlyCard | null) => void;
}

interface ShownCardsProps extends ReadOnlyDeckListProps {
  /** The categories to show, in the page's order. */
  readonly shown: readonly CardGroup[];
  /** Whether the reader chose one category. */
  readonly isFiltered: boolean;
}

/** The chosen categories, in the view the reader chose. */
function ShownCards({
  deck,
  commandZone,
  cards,
  onPreview,
  shown,
  isFiltered,
}: ShownCardsProps) {
  const view = useShownReaderView();
  switch (view) {
    case "list":
      return (
        <>
          <div className={LIST_COLUMNS_CLASS}>
            {shown.map((group) => (
              <TextGroup
                key={group.id}
                group={group}
                format={deck.format}
                onPreview={onPreview}
              />
            ))}
          </div>
          {shown.some((group) =>
            group.cards.some((card) => isGameChangerInFormat(card, deck.format))
          ) && <GameChangerNote />}
        </>
      );
    case "cards":
      return shown.map((group) => <ImageGroup key={group.id} group={group} />);
    case "stacks":
      return <OnDemandView code={readerStacksCode} view={{ groups: shown }} />;
    case "text":
      return (
        <OnDemandView
          code={readerTextCode}
          view={{ deck, commandZone, cards, groups: shown, isFiltered }}
        />
      );
    default: {
      const unhandled: never = view;
      return unhandled;
    }
  }
}

/**
 * The deck with its category filter and its views. It opens on the view this
 * browser remembers, at first the list, which shows a hundred cards on one
 * screen.
 */
export function ReadOnlyDeckList(props: ReadOnlyDeckListProps) {
  const { cards } = props;
  const t = useTranslations("deck.share");
  const categoryName = useCategoryName();
  const [category, setCategory] = useState<string>(ALL);
  const groups = useMemo(() => groupByCategory(cards), [cards]);
  const isFiltered = category !== ALL;
  const shown = isFiltered
    ? groups.filter((group) => group.id === category)
    : groups;

  if (groups.length === 0) return null;

  return (
    <div>
      <div className={LIST_FILTER_CLASS}>
        <div
          role="toolbar"
          aria-label={t("filterLabel")}
          className="flex min-w-0 flex-1 [scrollbar-width:none] gap-x-3 self-end overflow-x-auto sm:gap-x-5 lg:flex-wrap lg:overflow-visible"
        >
          <CategoryButton
            label={t("filterAll")}
            pressed={!isFiltered}
            onPress={() => setCategory(ALL)}
          />
          {groups.map((group) => (
            <CategoryButton
              key={group.id}
              label={categoryName(group.id)}
              count={group.count}
              pressed={category === group.id}
              onPress={() => setCategory(group.id)}
            />
          ))}
        </div>
        <ReaderViewSwitch />
      </div>
      <ShownCards {...props} shown={shown} isFiltered={isFiltered} />
    </div>
  );
}
