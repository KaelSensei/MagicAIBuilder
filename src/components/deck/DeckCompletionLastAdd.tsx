"use client";
/**
 * The last proposal added to the deck in an earlier visit, with a button that takes it back (I-76
 * requirement 8.2): the undo must not end with the page that made the add.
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
  if (newest?.changeSet.kind !== "completion") return null;
  const { changeSet } = newest;
  return (
    <LastAdd
      key={changeSet.id}
      deckId={deckId}
      changeSet={changeSet}
      onUndone={onUndone}
    />
  );
}

function LastAdd({
  deckId,
  changeSet,
  onUndone,
}: DeckCompletionLastAddProps & { readonly changeSet: ChangeSetAnswer }) {
  const t = useTranslations("deck.completion.all");
  const format = useFormatter();
  const heading = useId();
  const undo = useChangeSetUndo(deckId, onUndone);
  const cards = changeSet.lines.map(({ name, from, to }) =>
    to - from > 1 ? `${name} ×${to - from}` : name
  );
  return (
    <section
      aria-labelledby={heading}
      className="mb-6 space-y-2 rounded-lg border border-[var(--border)] p-4 text-sm"
    >
      <h2 id={heading} className="font-semibold">
        {t("last", {
          date: format.dateTime(new Date(changeSet.appliedAt), {
            dateStyle: "medium",
            timeStyle: "short",
          }),
        })}
      </h2>
      <p className="[overflow-wrap:anywhere]">{cards.join(", ")}</p>
      {undo.step !== "over" && (
        <CompletionWriteButton
          deckId={deckId}
          onPress={() => undo.undo(changeSet)}
        >
          {t(undo.step === "confirm" ? "confirm" : "undoLast")}
        </CompletionWriteButton>
      )}
      <output className="block">{undo.isPending && t("undoing")}</output>
      <ChangeSetUndoWords undo={undo} snapshotName={changeSet.snapshotName} />
    </section>
  );
}
