"use client";
/**
 * The last proposal added to the deck, or the last swap for an owned card, made in an earlier visit,
 * with a button that takes it back (I-76 requirement 8.2): the undo must not end with the page that made the add.
 *
 * Deck building (ui). It renders nothing while the answer loads, when nothing can be taken back or
 * when it cannot be read: the saved version stays in the deck's History either way.
 *
 * @module deck/DeckCompletionLastAdd
 */
import { useQuery } from "@tanstack/react-query";
import { useFormatter, useTranslations } from "next-intl";
import { useId } from "react";
import { useChangeSetUndo } from "@/hooks/useChangeSetUndo";
import {
  newestChangeSetKey,
  readNewestChangeSet,
} from "@/lib/db/change-set-api";
import type { CopiesMove } from "@/lib/deck/change-set/change-set";
import type { ChangeSetAnswer } from "@/lib/deck/change-set/change-set-answer";
import { ChangeSetUndoWords } from "./ChangeSetUndoWords";
import { CompletionWriteButton } from "./CompletionWriteButton";

interface DeckCompletionLastAddProps {
  readonly deckId: string;
  /** The deck was read as changed; `news` says what happened. */
  readonly onUndone: (news: string) => void;
}

/** Reads the deck's newest change set once per visit, and again after an undo. */
export function DeckCompletionLastAdd({
  deckId,
  onUndone,
}: DeckCompletionLastAddProps) {
  const { data: newest } = useQuery({
    queryKey: newestChangeSetKey(deckId),
    queryFn: () => readNewestChangeSet(deckId),
    retry: false,
    // The page's own add has its own undo: a read after it would show the same cards twice.
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (!newest) return null;
  const { changeSet } = newest;
  const last = { deckId, changeSet, onUndone };
  switch (changeSet.kind) {
    case "completion":
      return <LastAdd key={changeSet.id} {...last} />;
    case "substitute":
      return <LastSwap key={changeSet.id} {...last} />;
    // The printing rule's own dialog takes it back.
    case "manaBase":
    case "printingRule":
      return null;
    default: {
      const unknown: never = changeSet.kind;
      return unknown;
    }
  }
}

interface LastChangeProps extends DeckCompletionLastAddProps {
  readonly changeSet: ChangeSetAnswer;
}

function LastAdd(change: LastChangeProps) {
  const t = useTranslations("deck.completion.all");
  const { appliedAt, lines } = change.changeSet;
  const cards = lines.map(({ name, from, to }) =>
    to - from > 1 ? `${name} ×${to - from}` : name
  );
  return (
    <LastChange
      {...change}
      title={t("last", { date: useWhen(appliedAt) })}
      cards={cards.join(", ")}
      labels={{ undo: t("undoLast"), confirm: t("confirm") }}
      working={t("undoing")}
    />
  );
}

function LastSwap(change: LastChangeProps) {
  const t = useTranslations("deck.substitute");
  const { appliedAt, lines } = change.changeSet;
  const namesOf = (isMoved: (line: CopiesMove) => boolean) =>
    lines
      .filter(isMoved)
      .map(({ name }) => name)
      .join(", ");
  return (
    <LastChange
      {...change}
      title={t("last", { date: useWhen(appliedAt) })}
      cards={t("lastCards", {
        incoming: namesOf(
          ({ from, to, inConsidering }) => to > from && !inConsidering
        ),
        name: namesOf(({ from, to }) => to < from),
      })}
      labels={{ undo: t("undoLast"), confirm: t("confirm") }}
      working={t("undoing")}
    />
  );
}

/** The day and time of a change, as the player's language writes them. */
function useWhen(appliedAt: string): string {
  return useFormatter().dateTime(new Date(appliedAt), {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** What was changed, and the undo with its words. */
function LastChange({
  deckId,
  changeSet,
  onUndone,
  title,
  cards,
  labels,
  working,
}: LastChangeProps & {
  readonly title: string;
  readonly cards: string;
  /** What the button says before the first press, then once the player has read the preview. */
  readonly labels: { readonly undo: string; readonly confirm: string };
  /** Said while the undo runs. */
  readonly working: string;
}) {
  const heading = useId();
  const undo = useChangeSetUndo(deckId, onUndone);
  return (
    <section
      aria-labelledby={heading}
      className="mb-6 space-y-2 rounded-lg border border-[var(--border)] p-4 text-sm"
    >
      <h2 id={heading} className="font-semibold">
        {title}
      </h2>
      <p className="[overflow-wrap:anywhere]">{cards}</p>
      {undo.step !== "over" && (
        <CompletionWriteButton
          deckId={deckId}
          onPress={() => undo.undo(changeSet)}
        >
          {labels[undo.step]}
        </CompletionWriteButton>
      )}
      <output className="block">{undo.isPending && working}</output>
      <ChangeSetUndoWords undo={undo} snapshotName={changeSet.snapshotName} />
    </section>
  );
}
