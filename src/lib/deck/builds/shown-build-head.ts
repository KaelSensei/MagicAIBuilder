/**
 * What a deck's page and its answers say of the builds others may read (I-55 9.4), beside the cards.
 *
 * Deck building, types only, safe in the browser. `shown-build.ts` makes them.
 *
 * @module deck/builds/shown-build-head
 */
import type { CommandSlot } from "@/lib/deck/bulk-edit-command-zone";
import type { DeckZone } from "@/lib/deck/types";

/** A build in the choice a deck's page offers. */
export interface ShownBuildChoice {
  /** Its `?build=`. */
  readonly slug: string;
  readonly name: string;
}

/** One thing that sets a shown build apart from the main build. */
export type ShownBuildChange =
  | {
      readonly kind: "slot";
      readonly slot: CommandSlot;
      /** Null when the build leaves the slot empty. */
      readonly name: string | null;
      readonly mainName: string | null;
    }
  | {
      /** `out`: with the copies the main build has. */
      readonly kind: "add" | "out";
      readonly name: string;
      readonly zone: DeckZone;
      readonly quantity: number;
    }
  | {
      readonly kind: "quantity";
      readonly name: string;
      readonly zone: DeckZone;
      readonly quantity: number;
      readonly mainQuantity: number;
    }
  | {
      readonly kind: "printing";
      readonly name: string;
      readonly zone: DeckZone;
    };

/** A shown build, but its cards and its bracket, which take the deck's place. */
export interface ShownBuildHead extends ShownBuildChoice {
  readonly description: string | null;
  readonly changes: readonly ShownBuildChange[];
}

/** The builds others may read, on a deck they read. */
export interface DeckWithShownBuilds {
  /** Those its owner shows, in the owner's order; absent when there is none. */
  readonly builds?: readonly ShownBuildChoice[];
  /** The one the deck is read on; absent for the main build. */
  readonly shownBuild?: ShownBuildHead;
}
