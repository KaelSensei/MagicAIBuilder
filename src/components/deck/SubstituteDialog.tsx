"use client";
/**
 * Owned cards that do the job of one deck card the player lacks, each with its reason; one press
 * swaps one in, one press takes the swap back (I-76 slice 10, group 9).
 *
 * Deck building (ui). It words the answer of `POST /api/decks/[id]/completion/substitute` and claims
 * no more than it: which job both cards do, by their own texts. The swap and its undo are a reviewed
 * change set, as on the completion page. Not responsible for: choosing the cards
 * (`propose-substitute.ts`) or the requests (`useOwnedSwap`).
 *
 * @module deck/SubstituteDialog
 */
import { useTranslations } from "next-intl";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { Button } from "@/components/ui/Button";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { Modal } from "@/components/ui/Modal";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { useOwnedSwap, type OwnedSwap } from "@/hooks/useOwnedSwap";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import type { DeckCard } from "@/lib/deck/types";
import { SubstituteOptions } from "./SubstituteOptions";
import { SwapDone } from "./SwapDone";

interface SubstituteDialogProps {
  /** A row of the main deck. */
  readonly card: DeckCard;
  /** The deck open in the builder. */
  readonly deckId: string;
  readonly onClose: () => void;
}

/** Asks as soon as it opens; it stays open while a write runs. */
export function SubstituteDialog({
  card,
  deckId,
  onClose,
}: SubstituteDialogProps) {
  const t = useTranslations("deck.substitute");
  const name = useLocalizedDeckName(card.name);
  const owned = useOwnedSwap({ deckId, cardId: card.id }, onClose);
  const { swap, isSwapping, news, newsLine } = owned;
  const isSwapped = swap?.outcome.kind === "swapped";
  return (
    <Modal
      open
      onClose={() => void owned.close()}
      title={t("title", { name })}
      maxWidth="max-w-xl"
      className={MODAL_PHONE_SHEET}
      returnFocusFallback={owned.rowToFocus}
    >
      <div className="px-5 py-4 text-sm text-[var(--text-primary)] [overflow-wrap:anywhere]">
        <output ref={newsLine} tabIndex={-1} className="mb-3 block empty:mb-0">
          {isSwapping && t("swapping")}
          {isSwapped && t("swapped", { incoming: swap.incoming.name, name })}
          {news}
        </output>
        <DialogStep deckId={deckId} name={name} owned={owned} />
      </div>
    </Modal>
  );
}

interface DialogStepProps {
  readonly deckId: string;
  /** The replaced card, in the player's language. */
  readonly name: string;
  readonly owned: OwnedSwap;
}

/** The undo after a swap; otherwise the question's answer, or why there is none. */
function DialogStep({ deckId, name, owned }: DialogStepProps) {
  const t = useTranslations("deck");
  const { question, swap, askAgain } = owned;
  if (swap?.outcome.kind === "swapped") {
    return (
      <SwapDone
        deckId={deckId}
        changeSet={swap.outcome.changeSet}
        onUndone={askAgain}
        onSettled={owned.onDeckChanged}
      />
    );
  }
  if (question.isPending) {
    return <output className="block">{t("completion.loading")}</output>;
  }
  if (question.error !== null || question.answer === undefined) {
    return (
      <div className="space-y-3">
        <p role="alert">
          {t(`substitute.errors.${problemOf(question.error)}`, { name })}
        </p>
        <Button className={TOUCH_MIN_HEIGHT} onClick={() => askAgain(null)}>
          {t("completion.retry")}
        </Button>
      </div>
    );
  }
  const { answer } = question;
  if (answer.kind === "owned") return <p>{t("substitute.owned", { name })}</p>;
  return (
    <SubstituteOptions
      deckId={deckId}
      name={name}
      answer={answer}
      onSwapIn={(incoming) => owned.swapIn(incoming, answer)}
      refusal={<SwapRefusal swap={swap} onAskAgain={() => askAgain(null)} />}
    />
  );
}

/** Why the question has no answer: a key of `deck.substitute.errors`. */
function problemOf(
  error: unknown
): "noCard" | "noCommander" | "signedOut" | "wait" | "failed" {
  if (!(error instanceof DeckApiError)) return "failed";
  switch (error.status) {
    case 401:
      return "signedOut";
    case 404:
      return "noCard";
    case 422:
      return "noCommander";
    case 429:
    case 503:
      return "wait";
    default:
      return "failed";
  }
}

/** Why nothing was swapped, and a new question when this answer no longer fits the deck. */
function SwapRefusal({
  swap,
  onAskAgain,
}: Pick<OwnedSwap, "swap"> & { readonly onAskAgain: () => void }) {
  const t = useTranslations("deck.substitute");
  if (swap === undefined) return null;
  const { kind } = swap.outcome;
  if (kind === "swapped" || kind === "unsure") return null;
  return (
    <div role="alert" className="space-y-2">
      <p>{t(`swapErrors.${kind}`, { incoming: swap.incoming.name })}</p>
      {(kind === "deckChanged" || kind === "refused") && (
        <Button className={TOUCH_MIN_HEIGHT} onClick={onAskAgain}>
          {t("again")}
        </Button>
      )}
    </div>
  );
}
