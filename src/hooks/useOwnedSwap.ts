"use client";
/**
 * One question about one deck row, "which card I own does this job?", and the swap that follows
 * (I-76 slice 10).
 *
 * Deck building (client). The row belongs to the deck open in the builder, and leaves it with the
 * swap. So the builder reads the deck again only when the dialog closes: the undo stays at hand until
 * then. Not responsible for: the words, or the undo (`useChangeSetUndo`).
 *
 * @module hooks/useOwnedSwap
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type RefObject,
} from "react";
import { useTranslations } from "next-intl";
import { useCompletionWriteTurn } from "@/hooks/useCompletionWrites";
import { askForSubstitutes } from "@/lib/db/substitute-api";
import { useDeckStore } from "@/lib/deck/store";
import type {
  SubstituteAnswer,
  SubstituteAnswerCard,
} from "@/lib/deck/substitute-answer";
import { swapForOwned, type SwapOutcome } from "@/lib/deck/swap-for-owned";
import { utcMinute } from "@/lib/deck/utc-minute";

/** The proposal, without the answer of a card already owned. */
export type SubstituteProposalAnswer = Extract<
  SubstituteAnswer,
  { readonly kind: "proposed" }
>;

/** The last swap asked for, and how it ended. */
interface AskedSwap {
  readonly incoming: SubstituteAnswerCard;
  readonly outcome: SwapOutcome;
}

/** The question, the swap and the way out of the dialog. */
export interface OwnedSwap {
  readonly question: {
    readonly answer: SubstituteAnswer | undefined;
    readonly error: unknown;
    readonly isPending: boolean;
  };
  readonly isSwapping: boolean;
  /** Undefined before the first swap, and once the question is asked again. */
  readonly swap: AskedSwap | undefined;
  readonly swapIn: (
    incoming: SubstituteAnswerCard,
    proposal: SubstituteProposalAnswer
  ) => void;
  /** What happened, above the new answer; null when the player asked for it. */
  readonly news: string | null;
  /** Takes the focus when the button that had it leaves. */
  readonly newsLine: RefObject<HTMLOutputElement | null>;
  readonly askAgain: (news: string | null) => void;
  /** The deck held by the builder is no longer the stored one. */
  readonly onDeckChanged: () => void;
  /** Closes once the builder shows the deck as stored; nothing while a write runs. */
  readonly close: () => Promise<void>;
  /** Where the focus goes on close: the row that opened the dialog, or the new card's once it left. */
  readonly rowToFocus: () => HTMLElement | null;
}

/**
 * @param row - the deck open in the builder, and its row to replace
 * @param onClose - runs once the dialog may leave
 */
export function useOwnedSwap(
  { deckId, cardId }: { readonly deckId: string; readonly cardId: string },
  onClose: () => void
): OwnedSwap {
  const t = useTranslations("deck.substitute");
  const { mutationKey, isBusy } = useCompletionWriteTurn(deckId);
  const [news, setNews] = useState<string | null>(null);
  const newsLine = useRef<HTMLOutputElement>(null);
  const incomingName = useRef<string | null>(null);
  const { onDeckChanged, readDeckAgain } = useStaleDeck(deckId);

  const question = useQuery({
    queryKey: ["deck-substitutes", deckId, cardId],
    queryFn: () => askForSubstitutes(deckId, cardId),
    retry: false,
    // An answer costs a read of the whole collection: only the player asks for another.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });

  const { mutate, data, reset, isPending } = useMutation({
    mutationKey,
    mutationFn: async ({
      incoming,
      proposal: { deckVersion, ruleVersion },
    }: {
      readonly incoming: SubstituteAnswerCard;
      readonly proposal: SubstituteProposalAnswer;
    }) => {
      const snapshotName = t("snapshotName", { time: utcMinute(new Date()) });
      const outcome = await swapForOwned(deckId, {
        expectedVersion: deckVersion,
        ruleVersion,
        snapshotName,
        cardId,
        scryfallId: incoming.scryfallId,
      });
      return { incoming, outcome, snapshotName };
    },
    onMutate: () => setNews(null),
    onSuccess: ({ incoming, outcome: { kind }, snapshotName }) => {
      if (kind === "swapped") {
        incomingName.current = incoming.name;
        newsLine.current?.focus();
      }
      if (kind === "unsure") askAgain(t("unsure", { version: snapshotName }));
      if (kind === "swapped" || kind === "unsure" || kind === "deckChanged")
        onDeckChanged();
    },
  });

  const askAgain = (why: string | null) => {
    setNews(why);
    newsLine.current?.focus();
    reset();
    void question.refetch();
  };

  return {
    question: {
      answer: question.data,
      error: question.error,
      isPending: question.isFetching,
    },
    isSwapping: isPending,
    swap: data,
    swapIn: (incoming, proposal) => mutate({ incoming, proposal }),
    news,
    newsLine,
    askAgain,
    onDeckChanged,
    close: async () => {
      if (isBusy) return;
      await readDeckAgain();
      onClose();
    },
    rowToFocus: useCallback(
      () => rowControlOf({ deckId, cardId }, incomingName.current),
      [deckId, cardId]
    ),
  };
}

/**
 * Remembers that the builder holds an older deck than the stored one. It is read again when asked,
 * or when the dialog leaves without being closed, as on a change of page.
 */
function useStaleDeck(deckId: string) {
  const isStale = useRef(false);
  const readDeckAgain = useCallback(async () => {
    if (!isStale.current) return;
    isStale.current = false;
    const { activeDeckId, reloadActiveDeck, reloadDeckOnNextOpen } =
      useDeckStore.getState();
    if (activeDeckId === deckId) await reloadActiveDeck();
    else reloadDeckOnNextOpen(deckId);
  }, [deckId]);
  useEffect(() => () => void readDeckAgain(), [readDeckAgain]);
  return {
    readDeckAgain,
    onDeckChanged: () => {
      isStale.current = true;
    },
  };
}

/** The row's own menu button while the row is there, otherwise the first button of the new card's. */
function rowControlOf(
  { deckId, cardId }: { readonly deckId: string; readonly cardId: string },
  incomingName: string | null
): HTMLElement | null {
  const incoming = useDeckStore
    .getState()
    .decks[deckId]?.cards.find(
      ({ zone, name }) => zone === "main" && name === incomingName
    );
  return (
    controlIn(cardId, "button[aria-haspopup='menu']") ??
    (incoming === undefined ? null : controlIn(incoming.id, "button"))
  );
}

const controlIn = (cardId: string, control: string) =>
  document.querySelector<HTMLElement>(
    `[data-deck-card="${CSS.escape(cardId)}"] ${control}`
  );
