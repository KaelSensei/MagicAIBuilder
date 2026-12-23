/**
 * What the last change to the folders did not do, read out at once by a
 * screen reader (I-01's error state).
 *
 * Deck library (ui). The line only words the refusal: `DeckFolderControls`
 * runs the change and gives the buttons back, so trying again is one press.
 *
 * @module deck/FolderFailureLine
 */
import { useTranslations } from "next-intl";
import type { FolderRefusal } from "@/lib/deck/deck-folder-client";

/** A change that was refused: to one folder, or the decks a move left behind. */
export type FolderFailure =
  | {
      readonly change: "create" | "rename" | "delete";
      readonly refusal: FolderRefusal;
    }
  | { readonly change: "move"; readonly deckCount: number };

/** The sentence of a refusal no other sentence explains, for each change. */
const FAILED_TEXT = {
  create: "createFailed",
  rename: "renameFailed",
  delete: "deleteFailed",
} as const;

/** The sentence of a refusal the player can act on. */
const REFUSAL_TEXT = {
  "name-taken": "nameTaken",
  missing: "folderMissing",
  "signed-out": "signedOut",
} as const;

/** One line that says what was not done, and why when that is known. */
export function FolderFailureLine({
  failure,
}: {
  readonly failure: FolderFailure;
}) {
  const t = useTranslations("deck.home.folders");

  function sentence(): string {
    if (failure.change === "move")
      return t("moveFailed", { count: failure.deckCount });
    if (failure.refusal === "failed") return t(FAILED_TEXT[failure.change]);
    return t(REFUSAL_TEXT[failure.refusal]);
  }

  return (
    <p role="alert" className="text-xs text-[var(--tone-danger)]">
      {sentence()}
    </p>
  );
}
