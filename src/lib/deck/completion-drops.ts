/**
 * The owned cards a rule kept out of a completion proposal, each with the rule (I-76
 * requirement 4.6).
 *
 * Deck building, pure. A drop is a card the engine reached before the one it proposed, or before it
 * ran out of cards for a job, and refused: without the rule, it was next in line. Only the rules of
 * the bracket, of two-card combos and of the companion are told. A card that is banned, not legal,
 * outside the colour identity or already in the deck is left out: a collection holds hundreds of
 * them, and they would drown the rest.
 *
 * Not responsible for: refusing (`legal-candidate.ts` and the engine, whose refusal is the reason
 * given here, never a second check) or the order the cards are tried in (`completion-ranking.ts`).
 *
 * @module deck/completion-drops
 */
import type { OwnedPoolAvailability } from "@/lib/collection/owned-pool";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { CandidateRefusal } from "./legal-candidate";
import type { SlotRole } from "./slot-roles";

/** Most cards shown, combo pieces aside; the rest are only counted. Product choice. */
const MAX_SHOWN = 5;

/** An owned card that makes a two-card infinite combo, and the card it makes it with. */
export interface HeldBackCard {
  readonly name: string;
  readonly with: string;
}

/**
 * Why the card was kept out, with the facts its sentence needs. The bracket is the proposal's own.
 *
 * - `gameChangerLimit`, `permanentFastManaLimit`: the deck, with the cards proposed before, holds
 *   the `limit` of its target bracket.
 * - `extraTurns`, `massLandDenial`: the bracket proposes none.
 * - `twoCardCombo`: it makes a two-card infinite combo `with` a card of the completed deck (4.3).
 * - `companion`: it breaks the companion's condition (CR 702.139a).
 */
export type DropReason =
  | {
      readonly rule: "gameChangerLimit" | "permanentFastManaLimit";
      readonly limit: number;
    }
  | { readonly rule: "extraTurns" | "massLandDenial" | "companion" }
  | { readonly rule: "twoCardCombo"; readonly with: string };

/** A refusal of the engine: a rule of the card alone in the deck, or a combo found by the lookup. */
export type CompletionRefusal =
  CandidateRefusal | Extract<DropReason, { readonly rule: "twoCardCombo" }>;

/** One owned card kept out, and the first rule that refused it. */
export interface CompletionDrop {
  readonly scryfallId: string;
  readonly name: string;
  readonly reason: DropReason;
}

/** The cards a rule kept out of one proposal. */
export interface CompletionDrops {
  /** The first ones, in the order of {@link dropsOf}: every combo piece, and five cards at least. */
  readonly shown: readonly CompletionDrop[];
  /** Every card kept out, those shown included. */
  readonly total: number;
}

/** A card the engine refused while it looked for a pick. */
export interface RefusedCard {
  readonly card: Pick<ScryfallCard, "id" | "name">;
  readonly availability: OwnedPoolAvailability;
  /** The job it was tried for. */
  readonly job: SlotRole;
  readonly refusal: CompletionRefusal;
}

/**
 * The drops worth telling: each card once, with its first refusal.
 *
 * Every combo piece comes first: it was in the proposal until the lookup, and the page says that the
 * list names it. Then the cards the player already considers for this deck. The engine fills one job
 * after another, so within each group the jobs take turns: otherwise the first one would take every
 * place.
 *
 * @param refused - every refusal of one proposal, in the order the engine met them
 * @returns the cards a bracket rule, a combo or the companion kept out
 */
export function dropsOf(refused: readonly RefusedCard[]): CompletionDrops {
  const drops = new Map<string, RankedDrop>();
  const told = new Map<SlotRole, number>();
  for (const { card, availability, job, refusal } of refused) {
    const reason = toldReason(refusal);
    // A refused card stays in the pool, so each later slot that wants its job refuses it again.
    if (reason === null || drops.has(card.id)) continue;
    const turn = told.get(job) ?? 0;
    told.set(job, turn + 1);
    drops.set(card.id, {
      drop: { scryfallId: card.id, name: card.name, reason },
      group: groupOf(reason, availability),
      turn,
    });
  }
  const ranked = [...drops.values()].toSorted(
    (a, b) => a.group - b.group || a.turn - b.turn
  );
  const comboPieces = ranked.filter(({ group }) => group === COMBO_PIECES);
  return {
    shown: ranked
      .slice(0, Math.max(MAX_SHOWN, comboPieces.length))
      .map(({ drop }) => drop),
    total: ranked.length,
  };
}

/** Whether the list tells this refusal, so a job it leaves short is short because of a rule. */
export const isTold = (refusal: CompletionRefusal): boolean =>
  toldReason(refusal) !== null;

interface RankedDrop {
  readonly drop: CompletionDrop;
  /** Lower comes first. */
  readonly group: number;
  /** How many cards tried for the same job were told before it. */
  readonly turn: number;
}

const COMBO_PIECES = 0;

function groupOf(
  { rule }: DropReason,
  availability: OwnedPoolAvailability
): number {
  if (rule === "twoCardCombo") return COMBO_PIECES;
  return availability === "considering" ? 1 : 2;
}

/** The reason as the page tells it, or null for a rule that would drown the list. */
function toldReason(refusal: CompletionRefusal): DropReason | null {
  switch (refusal.rule) {
    case "gameChangerLimit":
    case "permanentFastManaLimit":
      return { rule: refusal.rule, limit: refusal.limit };
    case "extraTurns":
    case "massLandDenial":
    case "companion":
      return { rule: refusal.rule };
    case "twoCardCombo":
      return { rule: refusal.rule, with: refusal.with };
    case "noCommander":
    case "notLegal":
    case "colorIdentity":
    case "copyLimit":
      return null;
    default: {
      const unknown: never = refusal;
      return unknown;
    }
  }
}
