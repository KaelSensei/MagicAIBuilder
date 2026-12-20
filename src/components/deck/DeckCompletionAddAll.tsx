"use client";
/**
 * The button that adds everything the proposal still holds, cards and basic lands, once the deck is
 * saved, then takes it all back (I-76 requirements 7.2, 8.1 and 8.2).
 *
 * Deck building (ui). It words what `addCompletion` did. One button adds, undoes or asks for a new
 * proposal in turn, so keyboard focus stays on it. Not responsible for the one-by-one buttons.
 *
 * @module deck/DeckCompletionAddAll
 */
import { useMutation } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import {
  useCompletionWriteTurn,
  type CompletionWrite,
} from "@/hooks/useCompletionWrites";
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
  /** The deck is back as it was saved: the proposal on screen no longer fits it. */
  readonly onUndone: () => void;
  /** The player asks for a proposal for the deck as it is now. */
  readonly onRenew: () => void;
}

/** `2026-12-20 18:05`: the minute in UTC, as the snapshot's name gives it (8.1). */
const utcMinute = (date: Date) =>
  date.toISOString().slice(0, 16).replace("T", " ");

/** The words before the click, the button, then what happened. */
export function DeckCompletionAddAll({
  deckId,
  batch,
  onStart,
  onAdded,
  onUndone,
  onRenew,
}: DeckCompletionAddAllProps) {
  const t = useTranslations("deck.completion.all");
  const describe = useBatchWords();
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
    },
    onSettled,
  });
  const undo = useMutation({
    mutationKey,
    mutationFn: (snapshotId: string) => restoreSnapshot(deckId, snapshotId),
    onSuccess: onUndone,
    onSettled,
  });
  const added = add.data?.kind === "added" ? add.data : null;
  const shown = add.isPending ? add.variables : batch;
  if (added === null && shown.lines.length + shown.basics.length === 0) {
    return null;
  }

  const next = () => {
    if (added) return undo.mutate(added.snapshotId);
    if (add.data?.kind === "deckChanged") return onRenew();
    return add.mutate(batch);
  };
  const label = () => {
    if (added) return t("undo");
    if (add.data?.kind === "deckChanged") return t("renew");
    return t("add", { what: describe(shown) });
  };
  return (
    <div className="space-y-2 text-sm">
      {added === null && <p>{t("savedFirst")}</p>}
      {/* Not `disabled`, which would drop the keyboard focus while the write runs. */}
      <Button
        aria-disabled={isBusy}
        className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        onClick={() => whenIdle(next)}
      >
        {label()}
      </Button>
      <output className="block space-y-1">
        {add.isPending && t("adding")}
        {undo.isPending && t("undoing")}
        {added && !undo.isPending && <AddedWords added={added} />}
      </output>
      {add.data && <Refusal outcome={add.data} />}
      {added && undo.isError && (
        <p role="alert">{t("undoFailed", { name: added.snapshotName })}</p>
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

/** Why nothing was added; nothing renders for a batch that was. */
function Refusal({ outcome }: { readonly outcome: AddCompletionOutcome }) {
  const t = useTranslations("deck.completion.all.errors");
  if (outcome.kind === "added") return null;
  return (
    <p role="alert">
      {outcome.kind === "noData"
        ? t("noData", { names: outcome.names.join(", ") })
        : t(outcome.kind)}
    </p>
  );
}
