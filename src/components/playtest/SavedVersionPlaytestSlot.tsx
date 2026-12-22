"use client";
/**
 * Lazy entry to the playtest of a saved version (I-07, US-07-14-02).
 *
 * Playtest (ui). `SnapshotsPanel` renders this slot and holds only the id of
 * the chosen snapshot. The playtest's code, in a chunk of its own, and the
 * version's cards are one on-demand part, so the player sees one loading
 * state, and a failure of either says so with Try again (`OnDemandDialog`).
 *
 * @module playtest/SavedVersionPlaytestSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { isSignedOutRefusal } from "@/lib/db/deck-api-answer";
import { readPlayedCards } from "@/lib/db/snapshot-api";
import type { Deck } from "@/lib/deck/types";
import type { SavedVersionAnswer } from "./SavedVersionPlaytest";

/** Reads the version; rejects only when trying again may help. */
async function readVersion(
  deckId: string,
  snapshotId: string
): Promise<SavedVersionAnswer> {
  try {
    const version = await readPlayedCards(deckId, snapshotId);
    return version === null
      ? { kind: "deleted" }
      : { kind: "version", version };
  } catch (error) {
    if (isSignedOutRefusal(error)) return { kind: "signed-out" };
    throw error;
  }
}

/** The playtest's code and the version it plays, read again for each opening. */
function savedVersionPart(deckId: string, snapshotId: string) {
  return onDemandPart("SavedVersionPlaytest", async () => {
    const [{ SavedVersionPlaytest }, answer] = await Promise.all([
      import("./SavedVersionPlaytest"),
      readVersion(deckId, snapshotId),
    ]);
    return { SavedVersionPlaytest, answer };
  });
}

interface ChosenVersionProps {
  /** The deck the version belongs to, as the builder holds it now. */
  readonly deck: Deck;
  readonly snapshotId: string;
  readonly onClose: () => void;
}

interface SavedVersionPlaytestSlotProps extends Omit<
  ChosenVersionProps,
  "snapshotId"
> {
  /** The snapshot the player asked to play, or null while none is. */
  readonly snapshotId: string | null;
}

/** The playtest of the chosen snapshot, or nothing while none is chosen. */
export function SavedVersionPlaytestSlot({
  snapshotId,
  ...props
}: SavedVersionPlaytestSlotProps) {
  if (snapshotId === null) return null;
  return <ChosenVersion key={snapshotId} snapshotId={snapshotId} {...props} />;
}

/** One opening: mounted while the version is played, so each one deals a new game. */
function ChosenVersion({ deck, snapshotId, onClose }: ChosenVersionProps) {
  const t = useTranslations("playtest");
  const [part] = useState(() => savedVersionPart(deck.id, snapshotId));
  return (
    <OnDemandDialog part={part} open title={t("title")} onClose={onClose}>
      {({ SavedVersionPlaytest, answer }) => (
        <SavedVersionPlaytest
          deck={deck}
          snapshotId={snapshotId}
          answer={answer}
          onClose={onClose}
        />
      )}
    </OnDemandDialog>
  );
}
