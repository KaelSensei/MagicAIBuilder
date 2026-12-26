"use client";
/**
 * The button that adds everything the proposal still holds, cards and basic lands, once the deck is
 * saved, then takes it all back (I-76 requirements 7.2, 8.1 and 8.2).
 *
 * Deck building (ui). It words what `addCompletion` did. One button adds, undoes or asks for a new
 * proposal in turn, so keyboard focus stays on it. When an answer is lost, the page reads the deck
 * again: every button of the old proposal could add a card a second time. Not responsible for the
 * one-by-one buttons.
 *
 * @module deck/DeckCompletionAddAll
 */
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  useCompletionWriteTurn,
  type CompletionWrite,
} from "@/hooks/useCompletionWrites";
import {
  DeckApiError,
  isSignedOutRefusal,
  isStaleDeckRefusal,
  mayHaveBeenSaved,
} from "@/lib/db/deck-api-answer";
import { restoreSnapshot } from "@/lib/db/snapshot-api";
import {
  addCompletion,
  type AddCompletionOutcome,
  type CompletionAdded,
  type CompletionBatch,
} from "@/lib/deck/add-completion";
import { useDeckStore } from "@/lib/deck/store";

interface DeckCompletionAddAllProps {
  readonly deckId: string;
  /** What is left to add; nothing renders when it holds no card and no basic land. */
  readonly batch: CompletionBatch;
  readonly onStart: () => void;
  readonly onAdded: (write: CompletionWrite) => void;
  /**
   * The proposal on screen no longer fits the deck: the page reads the deck again. `news` says why,
   * unless the player asked for it.
   */
  readonly onRenew: (news: string | null) => void;
}

/** `2026-12-20 18:05`: the minute in UTC, as the snapshot's name gives it (8.1). */
const utcMinute = (date: Date) =>
  date.toISOString().slice(0, 16).replace("T", " ");

type WholeWriteActions = Omit<DeckCompletionAddAllProps, "batch">;

/** The add of the whole batch and its undo, and what each tells the page. */
function useWholeWrites({
  deckId,
  onStart,
  onAdded,
  onRenew,
}: WholeWriteActions) {
  const t = useTranslations("deck.completion.all");
  const reloadDeck = useDeckStore((state) => state.reloadDeckOnNextOpen);
  const { mutationKey, isBusy, whenIdle } = useCompletionWriteTurn(deckId);
  // The builder may hold this deck, and a write whose answer was lost may still have landed.
  const onSettled = () => reloadDeck(deckId);
  const add = useMutation({
    mutationKey,
    mutationFn: (asked: CompletionBatch) => {
      const snapshotName = t("snapshotName", { time: utcMinute(new Date()) });
      return addCompletion({ deckId, snapshotName }, asked);
    },
    onMutate: onStart,
    onSuccess: (outcome) => {
      if (outcome.kind === "added") onAdded(writeOf(outcome));
      if (outcome.kind === "unsure") {
        onRenew(t("unsureAdded", { name: outcome.snapshotName }));
      }
    },
    onSettled,
  });
  const undo = useMutation({
    mutationKey,
    mutationFn: ({ snapshotId, version }: CompletionAdded) =>
      restoreSnapshot(deckId, snapshotId, version),
    onSuccess: () => onRenew(t("undone")),
    onError: (error, { snapshotName: name }) => {
      // The deck may be back already: the route reads it again after its transaction. To try again
      // would then meet a 409, and wrongly say that someone else changed the deck.
      if (mayHaveBeenSaved(error)) onRenew(t("unsureUndone", { name }));
    },
    onSettled,
  });
  return { add, undo, isBusy, whenIdle };
}

/** Why the server did not undo the add: the key of the sentence that says it. */
type UndoRefusal = "undoChanged" | "undoGone" | "undoSignedOut" | "undoFailed";

function undoRefusalOf(error: unknown): UndoRefusal {
  if (isStaleDeckRefusal(error)) return "undoChanged";
  if (isSignedOutRefusal(error)) return "undoSignedOut";
  return error instanceof DeckApiError && error.status === 404
    ? "undoGone"
    : "undoFailed";
}

/** To press "Undo" again would meet the same refusal. */
const isUndoOver = (refusal: UndoRefusal) =>
  refusal === "undoChanged" || refusal === "undoGone";

/** What the button does next. `renew`: the deck has moved on, so the proposal no longer fits it. */
function nextStep(
  outcome: AddCompletionOutcome | undefined,
  undoError: unknown
): "add" | "undo" | "renew" {
  switch (outcome?.kind) {
    case "added":
      return isUndoOver(undoRefusalOf(undoError)) ? "renew" : "undo";
    case "deckChanged":
    case "refused":
    case "noRoom":
      return "renew";
    default:
      return "add";
  }
}

/** The words before the click, the button, then what happened. */
export function DeckCompletionAddAll({
  batch,
  ...actions
}: DeckCompletionAddAllProps) {
  const t = useTranslations("deck.completion.all");
  const describe = useBatchWords();
  const { add, undo, isBusy, whenIdle } = useWholeWrites(actions);
  const added = add.data?.kind === "added" ? add.data : null;
  const shown = add.isPending ? add.variables : batch;
  if (added === null && shown.lines.length + shown.basics.length === 0) {
    return null;
  }

  const step = nextStep(add.data, undo.error);
  const press = () => {
    if (step === "renew") return actions.onRenew(null);
    return added ? undo.mutate(added) : add.mutate(batch);
  };
  return (
    <div className="space-y-2 text-sm">
      {added === null && <p>{t("savedFirst")}</p>}
      {/* Not `disabled`, which would drop the keyboard focus while the write runs. */}
      <Button
        aria-disabled={isBusy}
        className={cn(
          "aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
          TOUCH_MIN_HEIGHT
        )}
        // The second click of a double click may land once "Add" has become "Undo": it is not a new wish.
        onClick={({ detail }) => {
          if (detail < 2) whenIdle(press);
        }}
      >
        {t(step, { what: describe(shown) })}
      </Button>
      <output className="block space-y-1">
        {add.isPending && t("adding")}
        {undo.isPending && t("undoing")}
        {added && !undo.isPending && <AddedWords added={added} />}
      </output>
      {add.data && <Refusal outcome={add.data} />}
      {added && undo.isError && (
        <p role="alert">
          {t(undoRefusalOf(undo.error), { name: added.snapshotName })}
        </p>
      )}
    </div>
  );
}

const writeOf = ({ lines, basics, version }: CompletionAdded) => ({
  items: [
    ...lines.map(({ scryfallId }) => scryfallId),
    ...basics.map(({ name }) => name),
  ],
  version,
});

/** "12 cards and 18 basic lands", for a batch or for what was added of it. */
function useBatchWords() {
  const t = useTranslations("deck.completion.all");
  return ({ lines, basics }: Pick<CompletionBatch, "lines" | "basics">) =>
    t("what", {
      cards: lines.length,
      lands: basics.reduce((lands, { count }) => lands + count, 0),
    });
}

function AddedWords({ added }: { readonly added: CompletionAdded }) {
  const t = useTranslations("deck.completion.all");
  const describe = useBatchWords();
  return (
    <>
      <span className="block">{t("added", { what: describe(added) })}</span>
      {added.noRoom.length > 0 && (
        <span className="block">
          {t("noRoom", { names: added.noRoom.join(", ") })}
        </span>
      )}
      <span className="block">
        {t("undoNote", { name: added.snapshotName })}
      </span>
    </>
  );
}

/** Why nothing was added; nothing renders for a batch that was, or that may be. */
function Refusal({ outcome }: { readonly outcome: AddCompletionOutcome }) {
  const t = useTranslations("deck.completion.all.errors");
  if (outcome.kind === "added" || outcome.kind === "unsure") return null;
  return (
    <p role="alert">
      {"names" in outcome
        ? t(outcome.kind, { names: outcome.names.join(", ") })
        : t(outcome.kind)}
    </p>
  );
}
