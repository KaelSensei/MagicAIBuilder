"use client";
/**
 * The playtest of a saved version (I-07, US-07-14-02): the game with the
 * version's cards, or why the version cannot be played.
 *
 * Playtest (ui), in a chunk of its own that `SavedVersionPlaytestSlot` loads.
 * The game never writes to the deck; the only thing it stores is the run the
 * player records, under the snapshot played.
 *
 * @module playtest/SavedVersionPlaytest
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Modal } from "@/components/ui/Modal";
import type { SavedVersion } from "@/lib/db/snapshot-api";
import { savedVersionDeck } from "@/lib/deck/saved-version-deck";
import type { Deck } from "@/lib/deck/types";
import { PlaytestModal } from "./PlaytestModal";

/**
 * What reading the version answered. `deleted` and `signed-out` are answers
 * and not failures: trying again would meet the same one.
 */
export type SavedVersionAnswer =
  | { readonly kind: "version"; readonly version: SavedVersion }
  | { readonly kind: "deleted" }
  | { readonly kind: "signed-out" };

interface SavedVersionPlaytestProps {
  /** The deck the version belongs to, for the settings a snapshot does not store. */
  readonly deck: Deck;
  readonly snapshotId: string;
  readonly answer: SavedVersionAnswer;
  readonly onClose: () => void;
}

/** The game, or a dialog that says the version is gone or the session ended. */
export function SavedVersionPlaytest({
  answer,
  ...props
}: SavedVersionPlaytestProps) {
  switch (answer.kind) {
    case "version":
      return <VersionGame version={answer.version} {...props} />;
    case "deleted":
      return (
        <CannotPlay messageKey="playtestDeleted" onClose={props.onClose} />
      );
    case "signed-out":
      return <CannotPlay messageKey="signedOut" onClose={props.onClose} />;
    default: {
      const exhaustive: never = answer;
      return exhaustive;
    }
  }
}

interface VersionGameProps extends Omit<SavedVersionPlaytestProps, "answer"> {
  readonly version: SavedVersion;
}

/** The playtest, dealt from the version's cards. */
function VersionGame({ deck, snapshotId, version, onClose }: VersionGameProps) {
  const played = useMemo(
    () => savedVersionDeck(deck, version.cards),
    [deck, version]
  );
  return (
    <PlaytestModal
      deck={played}
      currentDeck={deck}
      savedVersion={{ snapshotId, name: version.name }}
      onClose={onClose}
    />
  );
}

/** One sentence in a dialog, in the words of the History panel. */
function CannotPlay({
  messageKey,
  onClose,
}: {
  readonly messageKey: "playtestDeleted" | "signedOut";
  readonly onClose: () => void;
}) {
  const t = useTranslations("playtest");
  const tSnapshots = useTranslations("deck.snapshots");
  return (
    <Modal open onClose={onClose} title={t("title")}>
      <p
        role="alert"
        className="px-5 py-4 text-sm text-[var(--text-secondary)]"
      >
        {tSnapshots(messageKey)}
      </p>
    </Modal>
  );
}
