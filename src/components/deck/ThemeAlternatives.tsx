"use client";
/**
 * The on-theme alternatives of one off-theme card: the Scryfall query, shown
 * before it runs, then the cards it finds, to add one by one.
 *
 * Deck analysis (ui), I-102 slice 4 (requirements 4.1 to 4.3). Loaded on demand
 * by `ThemeAlternativesSlot`. The query stays on screen whatever comes back. A
 * change of the theme or of the commander writes another query, which waits for
 * the player again, so typing a handle sends nothing.
 * Not responsible for: the query and its reading (`lib/deck/theme-alternatives.ts`),
 * the request (`useThemeAlternatives`), or a card's row (`ThemeAlternativeRow`).
 *
 * @module components/deck/ThemeAlternatives
 */
import { useEffect, useId, useRef, useState, type RefObject } from "react";
import { useTranslations } from "next-intl";
import { searchFailureMessageKey } from "@/components/search/search-failure";
import { Button } from "@/components/ui/Button";
import { useThemeAlternatives } from "@/hooks/useThemeAlternatives";
import { getFormatConfig } from "@/lib/deck/formats";
import { alternativesQuery } from "@/lib/deck/theme-alternatives";
import type { DeckTheme } from "@/lib/deck/theme-match";
import type { RoleCategory } from "@/lib/deck/theme-role";
import type { Deck } from "@/lib/deck/types";
import { ThemeAlternativeRow } from "./ThemeAlternativeRow";

/** Cards shown at first, and added by each "Show more cards": two phone screens or so. */
const CARDS_AT_A_TIME = 20;

const NOTE_CLASS = "text-xs text-[var(--text-secondary)]";
/** 44 px high on a coarse pointer (I-117 requirement 6.1). */
const BUTTON_CLASS =
  "self-start aria-disabled:opacity-60 [@media(pointer:coarse)]:min-h-11";

/** The card to stand in for, and what bounds the search. */
export interface ThemeAlternativesProps {
  /** The off-theme card, which names the list */
  readonly cardName: string;
  /** The role it fills in the deck */
  readonly category: RoleCategory;
  readonly theme: DeckTheme;
  /** The open deck, which takes the cards added */
  readonly deck: Deck;
  /** Brings the player back to the theme's handles */
  readonly onChangeHandles: () => void;
}

/** The query and its results; each query starts afresh, not run yet. */
export function ThemeAlternatives(props: ThemeAlternativesProps) {
  const query = alternativesQuery(props.theme, props.category, props.deck);
  return <QueriedAlternatives key={query} query={query} {...props} />;
}

function QueriedAlternatives({
  query,
  ...props
}: ThemeAlternativesProps & { readonly query: string }) {
  const t = useTranslations("builder.theme.alternatives");
  const queryLabelId = useId();
  const [hasRun, setHasRun] = useState(false);
  const { theme, category } = props;
  const search = useThemeAlternatives({ query, theme, category, hasRun });
  const { found, isSearching, error, readOn } = search;
  const waitingLabel = error ? t("retry") : t("run");

  return (
    <div className="flex flex-col gap-2 border-l-2 border-[var(--line)] pb-2 pl-2">
      <div>
        <p id={queryLabelId} className={NOTE_CLASS}>
          {t("query")}
        </p>
        <code
          aria-labelledby={queryLabelId}
          className="block text-xs break-words text-[var(--text-primary)]"
        >
          {query}
        </code>
      </div>
      <SearchFailure error={error} />
      {found === null ? (
        <Button
          variant="secondary"
          className={BUTTON_CLASS}
          aria-disabled={isSearching}
          onClick={() => {
            if (isSearching) return;
            if (hasRun) readOn();
            else setHasRun(true);
          }}
        >
          {isSearching ? t("searching") : waitingLabel}
        </Button>
      ) : (
        <FoundAlternatives {...props} {...search} found={found} />
      )}
    </div>
  );
}

/** Why a page did not come: an outage, or a query Scryfall refused. */
function SearchFailure({ error }: { readonly error: Error | null }) {
  const t = useTranslations("builder.theme.alternatives");
  if (error === null) return null;
  const isRefused = searchFailureMessageKey(error) === "failure.rejectedQuery";
  return (
    <p role="alert" className={NOTE_CLASS}>
      {t(isRefused ? "rejected" : "unavailable")}
    </p>
  );
}

type FoundAlternativesProps = ThemeAlternativesProps &
  ReturnType<typeof useThemeAlternatives> & {
    readonly found: NonNullable<
      ReturnType<typeof useThemeAlternatives>["found"]
    >;
  };

/** The count, the cards, and the way to more; or that no card fills the role. */
function FoundAlternatives({
  cardName,
  category,
  theme,
  deck,
  onChangeHandles,
  found,
  isSearching,
  error,
  hasMore,
  readOn,
}: FoundAlternativesProps) {
  const t = useTranslations("builder.theme.alternatives");
  const [limit, setLimit] = useState(CARDS_AT_A_TIME);
  const [firstNew, setFirstNew] = useState(0);
  const regionRef = useRef<HTMLDivElement>(null);
  const shown = found.slice(0, limit);
  const waitingLabel = error ? t("retry") : t("showMore");
  useFocusOnNewCard(regionRef, firstNew, shown.length);

  const showMore = () => {
    if (isSearching) return;
    if (!error) {
      setFirstNew(shown.length);
      setLimit(shown.length + CARDS_AT_A_TIME);
    }
    if (hasMore && shown.length + CARDS_AT_A_TIME > found.length) readOn();
  };

  if (found.length === 0 && !hasMore) {
    const hasIdentity =
      deck.commander !== null && getFormatConfig(deck.format).hasColorIdentity;
    return (
      <div ref={regionRef} tabIndex={-1} className="flex flex-col gap-2">
        <output className={NOTE_CLASS}>
          {t(hasIdentity ? "none" : "noneInFormat")}
        </output>
        <Button
          variant="secondary"
          className={BUTTON_CLASS}
          onClick={onChangeHandles}
        >
          {t("widen")}
        </Button>
      </div>
    );
  }
  return (
    <div ref={regionRef} tabIndex={-1} className="flex flex-col gap-2">
      <output className={NOTE_CLASS}>
        {t(hasMore ? "foundSoFar" : "found", { count: found.length })}
      </output>
      <ul
        aria-label={t("list", { name: cardName })}
        className="flex flex-col divide-y divide-[var(--line)]"
      >
        {shown.map((alternative) => (
          <ThemeAlternativeRow
            key={alternative.card.id}
            alternative={alternative}
            category={category}
            theme={theme}
            deck={deck}
          />
        ))}
      </ul>
      {hasMore || shown.length < found.length ? (
        <Button
          variant="secondary"
          className={BUTTON_CLASS}
          aria-disabled={isSearching}
          onClick={showMore}
        >
          {isSearching ? t("searching") : waitingLabel}
        </Button>
      ) : null}
    </div>
  );
}

/**
 * Gives the focus to the first card a press brought, when the button pressed
 * left the page with the focus on it. A player who moved on keeps their place.
 *
 * @param region - holds the list; takes the focus itself when there is no card
 * @param firstNew - the position of the first card the last press brought
 * @param shownCount - the cards on screen, whose change says they came
 */
function useFocusOnNewCard(
  region: RefObject<HTMLDivElement | null>,
  firstNew: number,
  shownCount: number
): void {
  useEffect(() => {
    if (document.activeElement !== document.body) return;
    const row = region.current?.querySelectorAll("li")[firstNew];
    (row ?? region.current)?.focus();
  }, [region, firstNew, shownCount]);
}
