/**
 * An edit of a build's cards, and why one is refused (I-55 3.3, 3.5).
 *
 * Deck building, pure. The shapes the page, the request and the server share; `build-edits.ts`
 * applies them.
 *
 * @module deck/builds/build-edit
 */
import { lineKey } from "@/lib/deck/bulk-edit";
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import type { BuildChange } from "@/lib/deck/deck-build";
import type { DeckZone } from "@/lib/deck/types";
import type { BuildCard, BuildChangeWithCard } from "./build-rows";
import type { BuildCards } from "./build-view";

/** An edit of one line, or of one command-zone slot. */
export type SingleBuildEdit =
  | {
      readonly kind: "setLine";
      readonly name: string;
      readonly zone: DeckZone;
      /** Copies the build should hold; 0 leaves the card out. */
      readonly quantity: number;
      /** The card, in the printing to hold; null keeps the line's own, or the main build's. */
      readonly card: BuildCard | null;
    }
  /** Drops the change of a line: it follows the main build again. */
  | {
      readonly kind: "followMainLine";
      readonly name: string;
      readonly zone: DeckZone;
    }
  | {
      readonly kind: "setSlot";
      readonly slot: CommandSlot;
      /** The card, flagged for the slot; null leaves the slot empty. */
      readonly card: BuildCard | null;
    }
  /** The slot follows the main build again. */
  | { readonly kind: "followMainSlot"; readonly slot: CommandSlot };

/** One thing the player does to a build's cards. */
export type BuildEdit =
  | SingleBuildEdit
  /** Made whole or not at all; at most one edit per line and per slot. */
  | { readonly kind: "together"; readonly edits: readonly SingleBuildEdit[] };

/** A build's cards, with the format its copy limit follows. */
export interface EditableBuild extends BuildCards {
  readonly format: string;
}

/**
 * Why an edit changed nothing:
 * - `copy-limit`: the deck may not hold more copies;
 * - `no-such-card`: neither build has the card;
 * - `held`: the main build changed that line or slot since the build did, and the player has not
 *   settled it yet: until then the build takes no edit (4.4);
 * - `too-many-changes`: the build has as many changes as it may;
 * - `no-pair`: the two commanders cannot lead together (CR 702.124);
 * - `no-companion`: the card cannot be this deck's companion (CR 702.139).
 */
export type BuildEditRefusal =
  | "copy-limit"
  | "no-such-card"
  | "held"
  | "too-many-changes"
  | "no-pair"
  | "no-companion";

/** An edit refused, and what it is about. */
export interface RefusedEdit {
  readonly reason: BuildEditRefusal;
  /** The card's name; the slot when the edit is about no card, or the slot is `held`. */
  readonly subject: string;
}

/** The build's changes after its edits, or the first edit refused. */
export type BuildEditResult =
  | {
      readonly kind: "edited";
      readonly changes: readonly BuildChangeWithCard[];
    }
  | ({ readonly kind: "refused" } & RefusedEdit);

/** What an edit is about, for a message. */
export function subjectOf(edit: SingleBuildEdit): string {
  if (edit.kind === "setSlot") return edit.card?.name ?? edit.slot;
  return edit.kind === "followMainSlot" ? edit.slot : edit.name;
}

/** A line of a build, or one of its command-zone slots. */
export type BuildPlace =
  | { readonly name: string; readonly zone: DeckZone }
  | { readonly slot: CommandSlot };

/** One key for a line or a slot: a build has one change for each (1.3). */
export const placeOf = (
  about: BuildPlace | BuildChange | SingleBuildEdit
): string => ("slot" in about ? about.slot : lineKey(about.name, about.zone));
