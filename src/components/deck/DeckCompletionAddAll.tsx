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
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useChangeSetUndo, type ChangeSetUndo } from "@/hooks/useChangeSetUndo";
import {
  useCompletionWriteTurn,
  type CompletionWrite,
} from "@/hooks/useCompletionWrites";
import { newestChangeSetKey } from "@/lib/db/change-set-api";
import {
  addCompletion,
  type AddCompletionOutcome,
  type CompletionAdded,
  type CompletionBatch,
} from "@/lib/deck/add-completion";
import { useDeckStore } from "@/lib/deck/store";
import { ChangeSetUndoWords } from "./ChangeSetUndoWords";
import { CompletionWriteButton } from "./CompletionWriteButton";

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

/** The add of the whole batch, and what it tells the page. */
function useWholeAdd({
  deckId,
  onStart,
  onAdded,
  onRenew,
}: Omit<DeckCompletionAddAllProps, "batch">) {
  const t = useTranslations("deck.completion.all");
  const queryClient = useQueryClient();
  const reloadDeck = useDeckStore((state) => state.reloadDeckOnNextOpen);
  const { mutationKey } = useCompletionWriteTurn(deckId);
  return useMutation({
    mutationKey,
    mutationFn: (asked: CompletionBatch) => {
      const snapshotName = t("snapshotName", { time: utcMinute(new Date()) });
      return addCompletion({ deckId, snapshotName }, asked);
    },
    onMutate: onStart,
    onSuccess: (outcome) => {
      if (outcome.kind === "added") {
        onAdded(writeOf(outcome));
        // The add of an earlier visit is no longer the deck's last one.
        queryClient.setQueryData(newestChangeSetKey(deckId), null);
      }
      if (outcome.kind === "unsure") {
        onRenew(t("unsureAdded", { name: outcome.snapshotName }));
      }
    },
    // The builder may hold this deck, and a write whose answer was lost may still have landed.
    onSettled: () => reloadDeck(deckId),
  });
}

/** What the button does next. `renew`: the deck has moved on, so the proposal no longer fits it. */
function nextStep(
  outcome: AddCompletionOutcome | undefined,
  undoStep: ChangeSetUndo["step"]
): "add" | "undo" | "confirm" | "renew" {
  switch (outcome?.kind) {
    case "added":
      return undoStep === "over" ? "renew" : undoStep;
    case "deckChanged":
    case "refused":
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
  const { deckId, onRenew } = actions;
  const t = useTranslations("deck.completion.all");
  const describe = useBatchWords();
  const add = useWholeAdd(actions);
  const undo = useChangeSetUndo(deckId, onRenew);
  const added = add.data?.kind === "added" ? add.data : null;
  const shown = add.isPending ? add.variables : batch;
  if (added === null && shown.lines.length + shown.basics.length === 0) {
    return null;
  }

  const step = nextStep(add.data, undo.step);
  const press = () => {
    if (step === "renew") return onRenew(null);
    return added ? undo.undo(added.changeSet) : add.mutate(batch);
  };
  return (
    <div className="space-y-2 text-sm">
      {added === null && <p>{t("savedFirst")}</p>}
      <CompletionWriteButton deckId={deckId} onPress={press}>
        {t(step, { what: describe(shown) })}
      </CompletionWriteButton>
      <output className="block space-y-1">
        {add.isPending && t("adding")}
        {undo.isPending && t("undoing")}
        {added && !undo.isPending && <AddedWords added={added} />}
      </output>
      {add.data && <Refusal outcome={add.data} />}
      {added && (
        <ChangeSetUndoWords
          undo={undo}
          snapshotName={added.changeSet.snapshotName}
        />
      )}
    </div>
  );
}

const writeOf = ({ lines, basics, changeSet }: CompletionAdded) => ({
  items: [
    ...lines.map(({ scryfallId }) => scryfallId),
    ...basics.map(({ name }) => name),
  ],
  version: changeSet.version,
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
  const { snapshotName } = added.changeSet;
  return (
    <>
      <span className="block">{t("added", { what: describe(added) })}</span>
      {snapshotName !== null && (
        <span className="block">{t("undoNote", { name: snapshotName })}</span>
      )}
    </>
  );
}

/** Why nothing was added; nothing renders for a batch that was, or that may be. */
function Refusal({ outcome }: { readonly outcome: AddCompletionOutcome }) {
  const t = useTranslations("deck.completion.all.errors");
  if (outcome.kind === "added" || outcome.kind === "unsure") return null;
  const names = "names" in outcome ? outcome.names : [];
  return (
    <p role="alert">
      {t(outcome.kind, { count: names.length, names: names.join(", ") })}
    </p>
  );
}
