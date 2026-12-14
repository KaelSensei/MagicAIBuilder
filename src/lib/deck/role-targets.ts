/**
 * How many lands and how many cards of each job a Commander deck of each bracket wants, and what a
 * deck lacks (I-76 slice 2, requirement 3.4).
 *
 * Deck analysis, pure. The figures are the "Recommended" column of the guide's "Target composition"
 * tables (`docs/product/guides/commander-deckbuilding-by-bracket.md`, one per bracket); the guide is
 * the source and a test fails when the two differ. They are advice, not a rule of the game. Nothing
 * calls this yet: the completion of a deck (I-76 slice 5) will.
 *
 * Left out: the Game Changers (a limit, in `lib/constants/brackets.ts`) and
 * Bracket 5's counterspells and mana sources, which are no job of `slot-roles.ts`.
 *
 * @module deck/role-targets
 */
import type { BracketLevel } from "@/lib/constants/brackets";
import type { SlotRole } from "@/lib/deck/slot-roles";

/** What a figure rests on, as the guide labels it. */
export type TargetEvidence = "data" | "community" | "official";

/** The recommended count of one slot. */
export interface RoleTarget {
  readonly slot: "lands" | SlotRole;
  readonly min: number;
  /** Null when the guide sets no upper figure ("8+"). */
  readonly max: number | null;
  readonly evidence: readonly TargetEvidence[];
}

/** By bracket, in the guide's order. A slot the guide gives no figure for is absent. */
export const ROLE_TARGETS: Readonly<
  Record<BracketLevel, readonly RoleTarget[]>
> = {
  1: [
    target("lands", [37, 40], ["data"]),
    target("ramp", [8, 12], ["data"]),
    target("cardDraw", [8, null], ["data", "community"]),
    target("targetedInteraction", [4, 8], ["data"]),
  ],
  2: [
    target("lands", [36, 38], ["data"]),
    target("ramp", [9, 13], ["data", "community"]),
    target("cardDraw", [10, 12], ["data", "community"]),
    target("targetedInteraction", [8, 10], ["data", "community"]),
    target("massInteraction", [2, 3], ["data", "community"]),
    target("protection", [1, 3], ["community"]),
  ],
  3: [
    target("lands", [35, 37], ["data"]),
    target("ramp", [10, 14], ["data", "community"]),
    target("cardDraw", [10, null], ["data", "community"]),
    target("targetedInteraction", [10, 12], ["data", "community"]),
    target("massInteraction", [2, 3], ["data"]),
    target("tutor", [2, 5], ["data"]),
  ],
  4: [
    target("lands", [32, 35], ["data"]),
    target("ramp", [12, 18], ["data"]),
    target("cardDraw", [9, 12], ["data"]),
    target("targetedInteraction", [8, 12], ["data", "community"]),
    target("massInteraction", [1, 2], ["data"]),
    target("tutor", [4, 8], ["data"]),
  ],
  5: [
    target("lands", [24, 29], ["data", "community"]),
    target("ramp", [20, null], ["data"]),
    target("tutor", [8, 10], ["data"]),
  ],
};

/** The guide's average mana value range by bracket; one figure ("about 3.2") is both ends. */
export const AVERAGE_MANA_VALUE: Readonly<
  Record<BracketLevel, { readonly min: number; readonly max: number }>
> = {
  1: { min: 3.2, max: 3.2 },
  2: { min: 3.1, max: 3.3 },
  3: { min: 3.0, max: 3.2 },
  4: { min: 2.6, max: 3.0 },
  5: { min: 1.8, max: 2.4 },
};

/** The lands and the jobs of the cards a deck plays. */
export interface DeckRoles {
  readonly landCount: number;
  /** One entry per card, its jobs as `slotRolesOf` gives them. */
  readonly cards: readonly {
    readonly roles: readonly SlotRole[];
    readonly quantity: number;
  }[];
}

/** A target and where the deck stands. */
export interface RoleGap extends RoleTarget {
  readonly count: number;
  /** Cards to add to reach the minimum; 0 at it or above. */
  readonly missing: number;
}

/**
 * Compares a deck with the targets of a bracket. A card counts in each of its jobs.
 *
 * @returns one entry per target of that bracket, in the guide's order
 */
export function roleGaps(
  { landCount, cards }: DeckRoles,
  bracket: BracketLevel
): readonly RoleGap[] {
  const counts = new Map<RoleTarget["slot"], number>([["lands", landCount]]);
  for (const { roles, quantity } of cards) {
    for (const role of roles) {
      counts.set(role, (counts.get(role) ?? 0) + quantity);
    }
  }
  return ROLE_TARGETS[bracket].map((wanted) => {
    const count = counts.get(wanted.slot) ?? 0;
    return { ...wanted, count, missing: Math.max(0, wanted.min - count) };
  });
}

function target(
  slot: RoleTarget["slot"],
  [min, max]: readonly [min: number, max: number | null],
  evidence: readonly TargetEvidence[]
): RoleTarget {
  return { slot, min, max, evidence };
}
