"use client";
/**
 * A deck's cards as a reader sees them: by category in columns of text, or as
 * whole cards.
 *
 * Deck building (ui), shared by the public deck page and the share link's
 * page. The text view reports the card under the pointer, so the page can show
 * it whole beside the list; the card view gives the same images to a reader
 * without a pointer. Nothing here edits a deck.
 *
 * @module deck/ReadOnlyDeckList
 */
import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { LayoutGrid, List } from "lucide-react";
import {
  SegmentedControl,
  type SegmentedOption,
} from "@/components/ui/SegmentedControl";
import { cn } from "@/components/ui/utils";
import {
  groupCards,
  ImageGroup,
  TextGroup,
  useCategoryName,
  type ReadOnlyCard,
  type ReadOnlyDeck,
} from "./ReadOnlyCardGroups";
import { LIST_COLUMNS_CLASS, LIST_FILTER_CLASS } from "./deck-showcase-layout";

type ListView = "list" | "cards";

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
        "-mb-px flex shrink-0 items-baseline gap-1.5 border-b py-2.5 text-[0.8125rem] transition-colors",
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

/**
 * The list with its category filter and its two views. It opens on the text
 * view, which shows a hundred cards on one screen.
 */
export function ReadOnlyDeckList({
  deck,
  cards,
  onPreview,
}: ReadOnlyDeckListProps) {
  const t = useTranslations("deck.share");
  const categoryName = useCategoryName();
  const [category, setCategory] = useState<string>(ALL);
  const [view, setView] = useState<ListView>("list");
  const groups = useMemo(() => groupCards(cards), [cards]);
  const shown =
    category === ALL ? groups : groups.filter((group) => group.id === category);
  const views: readonly SegmentedOption<ListView>[] = [
    {
      value: "list",
      label: t("listView"),
      icon: <List className="h-4 w-4" />,
      hideLabel: true,
    },
    {
      value: "cards",
      label: t("cardsView"),
      icon: <LayoutGrid className="h-4 w-4" />,
      hideLabel: true,
    },
  ];

  if (groups.length === 0) return null;

  return (
    <div>
      <div className={LIST_FILTER_CLASS}>
        <div
          role="toolbar"
          aria-label={t("filterLabel")}
          className="flex min-w-0 flex-1 [scrollbar-width:none] gap-x-5 overflow-x-auto lg:flex-wrap lg:overflow-visible"
        >
          <CategoryButton
            label={t("filterAll")}
            pressed={category === ALL}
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
        <SegmentedControl
          aria-label={t("layout")}
          options={views}
          value={view}
          onChange={setView}
          className="shrink-0"
        />
      </div>
      {view === "list" ? (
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
      ) : (
        shown.map((group) => <ImageGroup key={group.id} group={group} />)
      )}
    </div>
  );
}
