"use client";
/**
 * The page that completes a deck from the player's collection: the proposed cards with the jobs
 * each does, and what stays short (I-76 slice 8, first part).
 *
 * Deck building (ui). It words the answer of `GET /api/decks/[id]/completion` and adds a card only
 * when the player presses a button, for one card or for all of them. The server is not asked again
 * after an add, a swap or a skip: the counts shown already take every card of the page into account.
 *
 * The role meter shows each job before and after the proposal (7.1); the average mana value, the
 * Game Changers and the owned share follow it (7.4). The owned cards a rule kept out, combo pieces
 * included, come last, on demand (4.6).
 *
 * Not responsible for: choosing the cards (`proposeCompletion`), counting them again after a swap or
 * a skip (`reviewCompletion`) or writing the whole proposal (`addCompletion`).
 *
 * @module deck/DeckCompletion
 */
import { useQuery, type UseQueryResult } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { useCompletionReview } from "@/hooks/useCompletionReview";
import {
  useCompletionProgress,
  type CompletionProgress,
} from "@/hooks/useCompletionWrites";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import { countDeckCards } from "@/lib/deck/deck-size";
import { DeckCompletionAddAll } from "./DeckCompletionAddAll";
import { DeckCompletionDrops } from "./DeckCompletionDrops";
import { DeckCompletionFigures } from "./DeckCompletionFigures";
import { DeckCompletionOpenSlots } from "./DeckCompletionOpenSlots";
import { DeckCompletionRoleMeter } from "./DeckCompletionRoleMeter";
import { DeckCompletionSlots } from "./DeckCompletionSlots";

/** Why there is no proposal, as the page words it (`deck.completion.errors`). */
type CompletionProblem = "noCommander" | "wait" | "failed";

/** An answer other than the proposal, by its HTTP status. */
class CompletionError extends Error {
  readonly problem: CompletionProblem;

  constructor(status: number) {
    super(`Deck completion failed (${status})`);
    this.name = "CompletionError";
    this.problem = problemOf(status);
  }
}

function problemOf(status: number): CompletionProblem {
  if (status === 422) return "noCommander";
  return status === 429 || status === 503 ? "wait" : "failed";
}

async function fetchCompletion(deckId: string): Promise<CompletionAnswer> {
  const response = await fetch(`/api/decks/${deckId}/completion`);
  if (!response.ok) throw new CompletionError(response.status);
  return response.json();
}

interface DeckCompletionProps {
  /** A deck of the signed-in player. */
  readonly deckId: string;
}

/** The proposal for one deck, or why there is none. */
export function DeckCompletion({ deckId }: DeckCompletionProps) {
  const [news, setNews] = useState<string | null>(null);
  const newsLine = useRef<HTMLOutputElement>(null);
  const query = useQuery({
    queryKey: ["deck-completion", deckId],
    queryFn: () => fetchCompletion(deckId),
    retry: false,
    // A proposal costs a read of the whole collection: only the player asks for another.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  /** Replaces the proposal. Its button goes with it, so the focus moves above what comes next. */
  const proposeAgain = (why: string | null) => {
    setNews(why);
    newsLine.current?.focus();
    void query.refetch();
  };

  return (
    <>
      <output ref={newsLine} tabIndex={-1} className="mb-4 block empty:mb-0">
        {news}
      </output>
      <CompletionOf
        deckId={deckId}
        query={query}
        onWrite={() => setNews(null)}
        proposeAgain={proposeAgain}
      />
    </>
  );
}

/** What the buttons of a proposal ask of the page. */
interface ProposalActions extends DeckCompletionProps {
  /** A card is added: the last news is no longer true of the deck. */
  readonly onWrite: () => void;
  /** @param why - what the player reads above the new proposal; null when they asked for it */
  readonly proposeAgain: (why: string | null) => void;
}

interface CompletionOfProps extends ProposalActions {
  readonly query: UseQueryResult<CompletionAnswer>;
}

/** The read under way, why it failed, or its proposal. */
function CompletionOf({ query, ...actions }: CompletionOfProps) {
  const t = useTranslations("deck.completion");
  const { data, dataUpdatedAt, error, isFetching, refetch } = query;
  if (isFetching) return <output className="block">{t("loading")}</output>;
  if (error) {
    return (
      <div className="space-y-4">
        <p role="alert">
          {t(
            `errors.${error instanceof CompletionError ? error.problem : "failed"}`
          )}
        </p>
        <Button variant="secondary" onClick={() => void refetch()}>
          {t("retry")}
        </Button>
      </div>
    );
  }
  // A new proposal starts with nothing added, even when its answer comes before "loading" shows.
  return data && <Proposal key={dataUpdatedAt} {...actions} answer={data} />;
}

interface ProposalProps extends ProposalActions {
  readonly answer: CompletionAnswer;
}

function Proposal({ deckId, answer, onWrite, proposeAgain }: ProposalProps) {
  const t = useTranslations("deck.completion");
  const choices = useCompletionReview(answer);
  const { review } = choices;
  const followed = useCompletionProgress(answer.deckVersion, review);
  const progress: CompletionProgress = {
    ...followed,
    onAdded: (write) => {
      onWrite();
      followed.onAdded(write);
    },
  };
  const { deckName, bracket, lines, combos, ownedCards, ownedCardsRead } =
    answer;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-bold [overflow-wrap:anywhere]">
          {t("title", { name: deckName })}
        </h1>
        <p className="text-sm text-[var(--text-secondary)]">
          {t("intro", { bracket })}
        </p>
        <p className="text-sm text-[var(--text-secondary)]">{t("limits")}</p>
        {combos.state === "notChecked" && (
          <p className="text-sm">{t("combosNotChecked")}</p>
        )}
        {combos.heldBack.length > 0 && (
          <p className="text-sm">
            {t("comboPiecesLeftOut", { count: combos.heldBack.length })}
          </p>
        )}
        {ownedCardsRead < ownedCards && (
          <p className="text-sm">
            {t("partial", { read: ownedCardsRead, total: ownedCards })}
          </p>
        )}
        <ButtonLink
          href={`/builder/${deckId}`}
          variant="secondary"
          className={TOUCH_MIN_HEIGHT}
        >
          {t("openDeck")}
        </ButtonLink>
      </header>
      <DeckCompletionRoleMeter meter={review.meter} />
      <DeckCompletionFigures
        bracket={bracket}
        figures={review.figures}
        ownedShare={review.ownedShare}
        hasCards={review.slots.some(({ isSkipped }) => !isSkipped)}
      />
      <DeckCompletionAddAll
        deckId={deckId}
        batch={progress.left}
        onStart={onWrite}
        onAdded={progress.onAdded}
        onRenew={proposeAgain}
      />
      {lines.length === 0 ? (
        <NothingToPropose answer={answer} />
      ) : (
        <DeckCompletionSlots
          deckId={deckId}
          choices={choices}
          progress={progress}
        />
      )}
      <DeckCompletionOpenSlots
        deckId={deckId}
        answer={answer}
        review={review}
        progress={progress}
      />
      <DeckCompletionDrops answer={answer} />
    </div>
  );
}

function NothingToPropose({ answer }: { readonly answer: CompletionAnswer }) {
  const t = useTranslations("deck.completion");
  if (answer.openSlots === 0) {
    return <p>{t("full", { count: countDeckCards(answer.deck) })}</p>;
  }
  if (answer.drops.total > 0) return <p>{t("allKeptOut")}</p>;
  if (answer.ownedCards > 0) return <p>{t("none")}</p>;
  return (
    <div className="space-y-3">
      <p>{t("emptyCollection")}</p>
      <ButtonLink href="/collection" className={TOUCH_MIN_HEIGHT}>
        {t("openCollection")}
      </ButtonLink>
    </div>
  );
}
