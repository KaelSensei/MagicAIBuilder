/**
 * The fingerprint of every list of a deck: its main build and each build's changes. A move of the
 * main build names the one its preview was made from, so that a build changed or deleted in another
 * tab meanwhile stops it, and not only the main build (I-55 4.8, 5.2).
 *
 * Deck building, server only for its hash. The names and the brackets of the builds are not part of
 * it: they change no card.
 *
 * @module deck/builds/lists-fingerprint
 */
import { createHash } from "node:crypto";
import type { LineState } from "@/lib/deck/deck-build";
import type { BuildChangeWithCard } from "./build-rows";
import type { DeckWithBuilds } from "./deck-build-store";
import { mainFingerprint } from "./main-fingerprint";

const heldBy = (state: LineState | null) =>
  state && [state.quantity, state.printing];

/** Spelled out field by field: PostgreSQL does not keep the order of a JSON object's keys. */
const inTuple = ({ change, card }: BuildChangeWithCard) =>
  change.target === "line"
    ? [
        change.zone,
        change.name,
        change.position,
        heldBy(change.expected),
        heldBy(change.value),
      ]
    : [change.slot, change.expected, change.value, card?.scryfallId ?? null];

/** @returns 64 hexadecimal characters */
export const listsFingerprint = ({
  main,
  builds,
}: Pick<DeckWithBuilds, "main" | "builds">): string =>
  createHash("sha256")
    .update(
      JSON.stringify([
        mainFingerprint(main.cards),
        builds.map(({ summary, changes }) => [
          summary.id,
          changes.map(inTuple),
        ]),
      ])
    )
    .digest("hex");
