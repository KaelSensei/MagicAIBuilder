"use client";
/**
 * The cards that changed since the deck was last goldfished (I-82), under the
 * name of the playtest they are compared with.
 *
 * Deck building (ui), in a chunk of its own: `PlaytestChangesSlot` loads it
 * when the player opens the section. It lists the changes and says nothing
 * about whether they were good.
 *
 * @module deck/PlaytestChanges
 */
import { useId, useMemo, type ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { RotateCcw } from "lucide-react";
import { EmptyState } from "@/components/help/EmptyState";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useLastPlayedList } from "@/hooks/useLastPlayedList";
import {
  changesSincePlaytest,
  type ChangesSincePlaytest,
} from "@/lib/deck/playtest-changes";
import type { PlayedSnapshotCard } from "@/lib/deck/snapshot-played-cards";
import type { Deck } from "@/lib/deck/types";
import type { PlaytestSession } from "@/lib/playtest/analytics";

/** What the section compares. */
export interface PlaytestChangesProps {
  readonly deckId: string;
  /** The deck as the builder holds it now; the lists follow its edits. */
  readonly currentDeck: Pick<Deck, "cards" | "commander" | "partner">;
  /** Changes whenever a snapshot of the deck is deleted (`useLastPlayedList`). */
  readonly savedListsRevision: number;
}

/** The changes since the last playtest, or a sentence that says why there are none to show. */
export function PlaytestChanges({
  deckId,
  currentDeck,
  savedListsRevision,
}: PlaytestChangesProps) {
  const t = useTranslations("deck.playtestChanges");
  const playtestValues = usePlaytestValues();
  const lastPlayed = useLastPlayedList(deckId, savedListsRevision);

  switch (lastPlayed.kind) {
    case "loading":
      return <Sentence>{t("loading")}</Sentence>;
    case "signed-out":
      return <Sentence>{t("signIn")}</Sentence>;
    case "no-playtest":
      return (
        <EmptyState className="text-xs" help="getting-started">
          {/* Announced, as the other answers are. */}
          <output>{t("noPlaytest")}</output>
        </EmptyState>
      );
    case "no-saved-list":
      return (
        <Sentence>
          {t("noSavedList", playtestValues(lastPlayed.playtest))}
        </Sentence>
      );
    case "failed":
      return (
        <div className="space-y-3">
          <ErrorLine>{t("failed")}</ErrorLine>
          <Button type="button" variant="secondary" onClick={lastPlayed.retry}>
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            {t("retry")}
          </Button>
        </div>
      );
    case "list":
      return (
        <Comparison
          playtest={lastPlayed.playtest}
          played={lastPlayed.cards}
          currentDeck={currentDeck}
        />
      );
    default: {
      const exhaustive: never = lastPlayed;
      return exhaustive;
    }
  }
}

/**
 * How a playtest is named in a sentence: its day, its result and its last
 * turn. The day is in UTC, as the playtest's own history names the same run.
 */
function usePlaytestValues() {
  const format = useFormatter();
  return ({ createdAt, result, turns }: PlaytestSession) => ({
    date: format.dateTime(createdAt, { dateStyle: "medium", timeZone: "UTC" }),
    result,
    turns,
  });
}

/** One sentence about the comparison, announced when it changes. */
function Sentence({ children }: { readonly children: ReactNode }) {
  return (
    <output className="block text-xs text-[var(--text-secondary)]">
      {children}
    </output>
  );
}

interface ComparisonProps {
  readonly playtest: PlaytestSession;
  readonly played: readonly PlayedSnapshotCard[];
  readonly currentDeck: PlaytestChangesProps["currentDeck"];
}

/** Whether the deck still plays the cards it was goldfished with. */
function isUnchanged(changes: ChangesSincePlaytest): boolean {
  return Object.values(changes).every((cards) => cards.length === 0);
}

/** The playtest compared with, then its three lists of changes; an empty list is left out. */
function Comparison({ playtest, played, currentDeck }: ComparisonProps) {
  const t = useTranslations("deck.playtestChanges");
  const playtestValues = usePlaytestValues();
  const changes = useMemo(
    () => changesSincePlaytest(played, currentDeck),
    [played, currentDeck]
  );
  const copies = (card: { readonly quantity: number }) =>
    t("copies", { count: card.quantity });

  return (
    <div className="space-y-3">
      <Sentence>
        {t(
          isUnchanged(changes) ? "unchanged" : "comparedWith",
          playtestValues(playtest)
        )}
      </Sentence>
      <ChangeList title={t("added")} cards={changes.added} copies={copies} />
      <ChangeList title={t("cut")} cards={changes.cut} copies={copies} />
      <ChangeList
        title={t("quantityChanged")}
        cards={changes.quantityChanged}
        copies={({ leftQuantity, rightQuantity }) =>
          t("fromTo", { before: leftQuantity, after: rightQuantity })
        }
      />
    </div>
  );
}

interface ChangeListProps<Card> {
  readonly title: string;
  readonly cards: readonly Card[];
  /** What the row says of the card's copies. */
  readonly copies: (card: Card) => string;
}

/** One titled list of changed cards; nothing at all when no card changed that way. */
function ChangeList<
  Card extends { readonly key: string; readonly name: string },
>({ title, cards, copies }: ChangeListProps<Card>) {
  const titleId = useId();
  if (cards.length === 0) return null;
  return (
    <div>
      <h3
        id={titleId}
        className="mb-1 text-xs font-medium text-[var(--text-secondary)]"
      >
        {title}
      </h3>
      <ul
        aria-labelledby={titleId}
        className="space-y-1 text-xs text-[var(--text-primary)]"
      >
        {cards.map((card) => (
          <li key={card.key} className="flex justify-between gap-3">
            <span className="min-w-0 break-words">{card.name}</span>
            <span className="shrink-0 tabular-nums text-[var(--text-secondary)]">
              {copies(card)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
