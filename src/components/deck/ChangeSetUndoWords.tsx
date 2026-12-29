"use client";
/**
 * What an undo says beside its button: what it would do to a deck changed since,
 * or why it did nothing (I-76 requirement 8.2).
 *
 * Deck building (ui).
 *
 * @module deck/ChangeSetUndoWords
 */
import { useTranslations } from "next-intl";
import type { ChangeSetUndo } from "@/hooks/useChangeSetUndo";
import type { RevertPreview } from "@/lib/deck/change-set/change-set-use-cases";

interface ChangeSetUndoWordsProps {
  readonly undo: Pick<ChangeSetUndo, "preview" | "refusal">;
  /** The saved version of the deck before the cards; null once it was deleted. */
  readonly snapshotName: string | null;
}

/** Renders nothing before the first press, or when it went through. */
export function ChangeSetUndoWords({
  undo: { preview, refusal },
  snapshotName,
}: ChangeSetUndoWordsProps) {
  const t = useTranslations("deck.completion.all");
  if (refusal !== null) {
    return (
      <div role="alert">
        <p>{t(refusal)}</p>
        {snapshotName !== null && (
          <p>{t("undoByHistory", { name: snapshotName })}</p>
        )}
      </div>
    );
  }
  return preview && <PreviewWords preview={preview} />;
}

function PreviewWords({
  preview: { moves, kept },
}: {
  readonly preview: RevertPreview;
}) {
  const t = useTranslations("deck.completion.all");
  return (
    <div role="alert" className="space-y-1 [overflow-wrap:anywhere]">
      <p>{t(moves.length === 0 ? "undoNothing" : "undoChanged")}</p>
      {(moves.length > 0 || kept.length > 0) && (
        <ul className="list-disc space-y-1 pl-5">
          {moves.map(({ inConsidering, ...move }) => (
            <li key={`${move.name} ${move.from} ${move.to} ${inConsidering}`}>
              {t(inConsidering ? "undoMoveConsidering" : "undoMove", {
                ...move,
              })}
            </li>
          ))}
          {kept.map(({ name, why }) => (
            <li key={`${name} ${why}`}>{t(`undoKept.${why}`, { name })}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
