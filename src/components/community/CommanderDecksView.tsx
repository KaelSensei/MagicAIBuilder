"use client";

import Image from "next/image";
import { useMemo, useState } from "react";
import {
  useFormatter,
  useTranslations,
  type NumberFormatOptions,
} from "next-intl";
import { Search, Star } from "lucide-react";
import { Link } from "@/i18n/navigation";
import {
  CARD_BACK_URL,
  normalizeScryfallImageUrl,
} from "@/lib/scryfall/images";
import { VoteButtons } from "./VoteButtons";
import type { CommanderDeckSummary } from "@/lib/community/discovery-types";
import { filterDiscoveryDecks } from "@/lib/community/discovery-filter";
import { EmptyState } from "@/components/help/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { PublicDeckComparison } from "./PublicDeckComparison";
import { SignInToVoteLink } from "./SignInToVoteLink";

interface CommanderDecksViewProps {
  readonly commanderName: string;
  readonly decks: readonly CommanderDeckSummary[];
  readonly canVote: boolean;
}

/** One decimal, as the ratings API rounds the average to tenths. */
const AVERAGE_RATING_FORMAT: Readonly<NumberFormatOptions> = {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
};

/** The rows a laptop shows as the page opens; a phone shows three. */
const ROWS_ON_OPENING = 5;

/**
 * One row of the discovery listing. On a phone the rating stands under the
 * deck's name, which takes the whole width and wraps (I-117 requirement 1.1).
 */
function DeckRow({
  deck,
  canVote,
  loadsFirst,
}: {
  readonly deck: CommanderDeckSummary;
  readonly canVote: boolean;
  /** Whether the row is on screen as the page opens: its art then loads first. */
  readonly loadsFirst: boolean;
}) {
  const t = useTranslations("deck.community");
  const tRatings = useTranslations("deck.ratings");
  const format = useFormatter();
  const authorName =
    deck.author?.name ?? deck.author?.username ?? t("anonymous");

  return (
    <li className={cn(cardSurfaceClassName, "flex items-center gap-4 p-3")}>
      <VoteButtons
        deckId={deck.id}
        deckName={deck.name}
        score={deck.score}
        viewerVote={deck.viewerVote ?? null}
        canVote={canVote}
      />

      <Image
        src={normalizeScryfallImageUrl(
          deck.commander.artCropUri || deck.commander.imageUri || CARD_BACK_URL
        )}
        alt={deck.commander.name}
        width={64}
        height={46}
        className="h-16 w-16 shrink-0 rounded-[var(--lumen-radius-md)] object-cover"
        unoptimized
        loading={loadsFirst ? "eager" : "lazy"}
        fetchPriority={loadsFirst ? "high" : undefined}
      />

      <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-4">
        <div className="min-w-0 flex-1">
          <Link
            href={`/deck/${deck.id}`}
            className="block font-medium wrap-anywhere sm:truncate text-[var(--text-primary)] transition-colors hover:text-[var(--accent-text)]"
          >
            {deck.name}
          </Link>
          <p className="text-xs text-[var(--text-secondary)] wrap-anywhere sm:truncate">
            {authorName} · {t("cards", { count: deck.cardCount })}
          </p>
        </div>

        <div className="mt-1 shrink-0 sm:mt-0 sm:text-right">
          {deck.ratingCount > 0 ? (
            <>
              <p className="flex items-center gap-1 sm:justify-end text-sm text-[var(--text-primary)]">
                <Star
                  className="w-3.5 h-3.5 text-[var(--tone-warning)]"
                  aria-hidden="true"
                />
                {format.number(deck.averageRating, AVERAGE_RATING_FORMAT)}
              </p>
              <p className="text-[0.6875rem] text-[var(--text-secondary)]">
                {t("ratedBy", { count: deck.ratingCount })}
              </p>
            </>
          ) : (
            <p className="text-[0.6875rem] text-[var(--text-secondary)]">
              {t("unrated")}
            </p>
          )}

          {deck.badge === "highly_rated" && (
            <span className="mt-1 inline-block rounded bg-[var(--tone-warning-fill)] px-2 py-0.5 text-[0.6875rem] font-medium text-[var(--tone-warning)]">
              {tRatings("badgeHighlyRated")}
            </span>
          )}
        </div>
      </div>
    </li>
  );
}

/** Nobody shares a deck of this commander yet: the reader's own can be the first. */
function NoPublicDecks({ isSignedIn }: { readonly isSignedIn: boolean }) {
  const t = useTranslations();
  return (
    <EmptyState
      className={cn(cardSurfaceClassName, "items-center p-6 text-center")}
      action={
        <ButtonLink
          href={isSignedIn ? "/decks" : "/builder/guest"}
          variant="secondary"
        >
          {isSignedIn ? t("help.myDecks") : t("landing.start.loggedOut")}
        </ButtonLink>
      }
      help="share-a-deck"
    >
      {t("deck.community.noDecks")}
    </EmptyState>
  );
}

/**
 * Public deck discovery for a single commander, ranked by community votes.
 */
export function CommanderDecksView({
  commanderName,
  decks,
  canVote,
}: CommanderDecksViewProps) {
  const t = useTranslations("deck.community");
  const [query, setQuery] = useState("");
  const visibleDecks = useMemo(
    () => filterDiscoveryDecks(decks, query),
    [decks, query]
  );

  return (
    <main
      id="main-content"
      className="mx-auto w-full max-w-4xl flex-1 px-4 py-8"
    >
      <header className="mb-6">
        <h1 className="text-2xl font-semibold text-[var(--text-primary)]">
          {t("commanderDecksTitle", { commander: commanderName })}
        </h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t("commanderDecksSubtitle")}
        </p>
        {decks.length > 0 && (
          <p className="mt-1 text-xs text-[var(--text-secondary)]">
            {t("deckCount", { count: decks.length })}
          </p>
        )}
      </header>

      {decks.length === 0 ? (
        <NoPublicDecks isSignedIn={canVote} />
      ) : (
        <>
          <div className="relative mb-4">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[var(--text-secondary)]" />
            <Input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t("filterPlaceholder")}
              aria-label={t("filterPlaceholder")}
              className={cn("w-full pl-10", TOUCH_MIN_HEIGHT)}
            />
          </div>
          <PublicDeckComparison decks={visibleDecks} />
          {visibleDecks.length === 0 ? (
            <p className={cn(cardSurfaceClassName, "p-6 text-center text-sm text-[var(--text-secondary)]")}>
              {t("filterEmpty")}
            </p>
          ) : (
            <>
              {!canVote && <SignInToVoteLink />}
              <ul className="space-y-2">
                {visibleDecks.map((deck, index) => (
                  <DeckRow
                    key={deck.id}
                    deck={deck}
                    canVote={canVote}
                    loadsFirst={index < ROWS_ON_OPENING}
                  />
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </main>
  );
}
