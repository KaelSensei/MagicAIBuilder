"use client";
/**
 * What restoring a saved version does to the deck's builds, before the deck is written (I-55 5.4).
 *
 * Deck building (ui), loaded on demand by `SnapshotsPanel` when the player confirms a restore. A
 * deck without another build has nothing to show and is restored at once.
 *
 * @module builder/builds/RestorePreview
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useSnapshotFailureMessage } from "@/hooks/useSnapshotFailureMessage";
import { DeckApiError } from "@/lib/db/deck-api-answer";
import { fetchDeckBuildCards } from "@/lib/db/deck-build-api";
import { fetchSnapshotCards, restoreSnapshot } from "@/lib/db/snapshot-api";
import type { BuildCard } from "@/lib/deck/builds/build-rows";
import type { DeckBuildCards } from "@/lib/deck/builds/deck-build-cards";
import { mainBuildSaved } from "./builds-on-page";
import { MainMovePreview } from "./MainMovePreview";
import { MoveMainConfirm, MoveMainFrame } from "./MoveMainDialog";

/** A saved version of a deck. */
export interface VersionOfDeck {
  readonly deckId: string;
  readonly snapshotId: string;
}

/** What the player is asked about: the lists of now, and the main build after the restore. */
export interface RestoreQuestion {
  readonly lists: DeckBuildCards;
  readonly restored: readonly BuildCard[];
}

/**
 * @returns null when there is nothing to show: no other build, or no such version any more, which
 *   the restore itself then says
 * @throws {DeckApiError} when the lists cannot be read
 */
export async function questionBeforeRestore({
  deckId,
  snapshotId,
}: VersionOfDeck): Promise<RestoreQuestion | null> {
  // An edit still on its way would move the version the restore names.
  await mainBuildSaved();
  const lists = await fetchDeckBuildCards(deckId);
  if (lists.builds.length === 0) return null;
  const restored = await fetchSnapshotCards(deckId, snapshotId);
  return restored && { lists, restored };
}

/** Props of {@link RestorePreviewDialog}. */
export interface RestorePreviewDialogProps extends VersionOfDeck {
  /** The version's name. */
  readonly name: string;
  /** The deck's stored format. */
  readonly format: string;
  /** What was read when the player asked. */
  readonly question: RestoreQuestion;
  readonly onRestored: () => void;
  readonly onClose: () => void;
  /** The button that asked is gone by the time the dialog closes. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** The dialog, open as long as it is mounted. */
export function RestorePreviewDialog({
  deckId,
  snapshotId,
  name,
  format,
  question: asked,
  onRestored,
  onClose,
  returnFocusFallback,
}: RestorePreviewDialogProps) {
  const t = useTranslations("builder.builds");
  const describeFailure = useSnapshotFailureMessage();
  const [question, setQuestion] = useState(asked);
  const [isBusy, setIsBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { lists, restored } = question;
  const version = { deckId, snapshotId };

  /** Restores over the lists on screen only. @returns why nothing was written, or null */
  const restore = async (): Promise<string | null> => {
    try {
      await restoreSnapshot(deckId, snapshotId, lists.version);
      return null;
    } catch (error) {
      if (!(error instanceof DeckApiError) || error.status !== 409) {
        return describeFailure("restore", error);
      }
    }
    try {
      setQuestion((await questionBeforeRestore(version)) ?? question);
      return t("move.failure.mainChanged");
    } catch (error) {
      return describeFailure("restore", error);
    }
  };
  const confirm = async () => {
    setIsBusy(true);
    setFailure(null);
    const why = await restore();
    setIsBusy(false);
    setFailure(why);
    if (why === null) onRestored();
  };

  return (
    <MoveMainFrame
      open
      title={t("restore.title", { name })}
      onClose={() => {
        if (!isBusy) onClose();
      }}
      returnFocusFallback={returnFocusFallback}
    >
      <p>{t("restore.explanation")}</p>
      <MainMovePreview
        format={format}
        before={lists.main}
        after={restored}
        builds={lists.builds}
      />
      <MoveMainConfirm
        isBusy={isBusy}
        failure={failure}
        backLabel={t("dialog.cancel")}
        onBack={onClose}
        confirmLabel={t("restore.confirm")}
        onConfirm={() => void confirm()}
      />
    </MoveMainFrame>
  );
}
