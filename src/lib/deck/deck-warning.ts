/**
 * What the bracket score warns about, as values: a kind and the numbers, names or colours its
 * sentence needs.
 *
 * Deck analysis, pure types. `scoreBracket` and `getCompanionDeckWarnings` build the warnings,
 * `groupDeckWarnings` sorts them by the action they ask for.
 *
 * Not responsible for: the words. The builder words a warning in the player's language
 * (`components/deck/deck-warning-text.ts`); the AI prompt reads the English of
 * `lib/ai/english-deck-warning.ts`.
 *
 * @module deck/deck-warning
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type { PipColor } from "./mana-alignment";

/** How many cards of one role a warning advises, both ends included. */
export interface AdvisedCount {
  readonly min: number;
  readonly max: number;
}

/** What breaks a companion's place or its deck-building rule (CR 702.139a). */
export type CompanionWarning =
  /** Lutri: "banned as a companion" in Commander, though the deck may run it. */
  | { readonly kind: "companionBanned" }
  /** The companion's colours outside the commander's identity, in WUBRG order. */
  | { readonly kind: "companionColors"; readonly colors: readonly PipColor[] }
  /** Permanent cards above the companion's mana value. */
  | {
      readonly kind: "companionManaValue";
      readonly max: number;
      /** The first offending names, sorted. */
      readonly names: readonly string[];
      /** Whether more cards break the rule than `names` holds. */
      readonly hasMore: boolean;
    }
  /** Copies of nonland cards with an odd mana value. */
  | { readonly kind: "companionOddManaValue"; readonly count: number }
  /** Cards of more than one colour. */
  | { readonly kind: "companionMulticolor"; readonly count: number }
  /** More nonland cards than the companion allows. */
  | {
      readonly kind: "companionNonlandLimit";
      readonly max: number;
      readonly count: number;
    };

/** One warning of `BracketScore.warnings`. Card names are sorted and named once. */
export type DeckWarning =
  | { readonly kind: "bannedCards"; readonly names: readonly string[] }
  | { readonly kind: "colorIdentity"; readonly names: readonly string[] }
  /** Two-card infinite combos, with the bracket floor they set. */
  | {
      readonly kind: "twoCardCombos";
      readonly count: number;
      readonly bracket: BracketLevel;
    }
  /** Game Changers past what Bracket 3 admits, with the floor they set. */
  | {
      readonly kind: "gameChangerFloor";
      readonly count: number;
      readonly bracket: BracketLevel;
    }
  /** Game Changers Bracket 3 admits, by name. */
  | {
      readonly kind: "gameChangers";
      readonly count: number;
      readonly names: readonly string[];
    }
  | {
      readonly kind: "lowRamp" | "lowDraw" | "lowLands";
      readonly count: number;
      readonly advised: AdvisedCount;
    }
  /** Fewer cards than the format's deck size. */
  | {
      readonly kind: "incompleteDeck";
      readonly count: number;
      readonly deckSize: number;
    }
  | CompanionWarning;
