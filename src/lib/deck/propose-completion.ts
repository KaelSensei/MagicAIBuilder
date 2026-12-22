/**
 * Proposes owned cards for the jobs a Commander deck still lacks (I-76 slice 5, first part;
 * decided as D-88: fixed rules, no model).
 *
 * Deck building, pure: the same deck and pool always give the same proposal, whatever the pool's
 * order. It proposes and changes nothing. Lands come first: their slots are kept before any job, and
 * `basic-land-split.ts` fills them with basics for the deck with the proposed cards. Each job is
 * brought to its minimum, the largest relative shortfall first.
 *
 * Left for later, with their own data: plan and flex slots (I-65's route roles), and the plan fit
 * and the price in the ranking (`completion-ranking.ts`). Two-card combos are
 * `completion-combo-guard.ts`. A slot no rule can fill stays open.
 *
 * @module deck/propose-completion
 */
import type { OwnedPoolAvailability } from "@/lib/collection/owned-pool";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  dropsOf,
  isTold,
  type CompletionDrops,
  type CompletionRefusal,
  type HeldBackCard,
  type RefusedCard,
} from "./completion-drops";
import {
  deckRolesOf,
  fillsOf,
  jobGaps,
  openJobs,
  type FilledRole,
  type JobGap,
} from "./completion-jobs";
import {
  completionOutcomeOf,
  type CompletionOutcome,
} from "./completion-outcome";
import {
  rankedForJob,
  withCard,
  type RankedCandidate,
  type RankingContext,
} from "./completion-ranking";
import { countDeckCards } from "./deck-size";
import { getFormatConfig } from "./formats";
import { landShapeOf } from "./land-shape";
import { candidateRefusal } from "./legal-candidate";
import { roleGaps } from "./role-targets";
import { slotRolesOf, type SlotRole } from "./slot-roles";
import { worksIn } from "./cost-reducer-colours";
import { makeDeckCard } from "./store-card-faces";
import type { Deck } from "./types";

/** Bump when the cards proposed change, so a stored proposal names the rule it used (5.4). */
export const COMPLETION_RULE_VERSION = 5;

/** One card of the pool, with its data from Scryfall. */
export interface CompletionCandidate {
  readonly card: ScryfallCard;
  readonly availability: OwnedPoolAvailability;
}

/** One proposed card and why. */
export interface CompletionLine extends CompletionCandidate {
  readonly fills: readonly FilledRole[];
}

/** A job still under its minimum, and what ran out: cards that do it, or open slots. */
export interface RoleShortfall {
  readonly role: SlotRole;
  readonly missing: number;
  /** `keptOut`: cards the player owns do the job, and a rule of `drops` refuses them. */
  readonly because: "noCandidate" | "keptOut" | "noSlot";
}

/** What finishes the deck, in the order it was picked. */
export interface CompletionProposal extends CompletionOutcome {
  /** Cards the deck lacks to reach its size, before the proposal. */
  readonly openSlots: number;
  /** How many of them are kept for lands. */
  readonly landSlots: number;
  readonly lines: readonly CompletionLine[];
  /** Slots neither kept for lands nor filled: the player's own choices. */
  readonly slotsLeft: number;
  readonly shortfalls: readonly RoleShortfall[];
  /** The owned cards a bracket rule, a combo or the companion kept out (4.6). */
  readonly drops: CompletionDrops;
}

/** What a proposal is made from. */
export interface CompletionInput {
  /** A Commander deck with its commander; without one, nothing is proposed. */
  readonly deck: Deck;
  readonly bracket: BracketLevel;
  readonly pool: readonly CompletionCandidate[];
  /** Cards of the pool a lookup found in a two-card combo: refused like any other rule's (4.3). */
  readonly heldBack?: readonly HeldBackCard[];
}

/**
 * Proposes cards for a deck's missing jobs.
 *
 * @returns the proposal; a full deck gets no line
 */
export function proposeCompletion({
  deck,
  bracket,
  pool,
  heldBack = [],
}: CompletionInput): CompletionProposal {
  const openSlots = Math.max(
    0,
    getFormatConfig("commander").deckSize - countDeckCards(deck)
  );
  const landSlots = Math.min(openSlots, missingLands(deck, bracket));
  const lines: CompletionLine[] = [];
  const withoutCandidate = new Map<SlotRole, RoleShortfall["because"]>();
  let left = rankable(pool, deck);
  // Told even when the engine does not come back to them: their job may be filled first.
  const refused = comboPiecesIn(left, heldBack);
  let projected = deck;

  while (lines.length < openSlots - landSlots) {
    const gaps = openJobsOf(projected, bracket);
    const gap = widestGap(gaps, withoutCandidate);
    if (gap === undefined) break;
    const context = { deck: projected, bracket, heldBack, gaps, gap };
    const { pick, passedOver } = bestCandidate(left, context);
    refused.push(...passedOver);
    if (pick === undefined) {
      // Adding cards only tightens the rules, so a job with no candidate now never gets one.
      withoutCandidate.set(
        gap.slot,
        passedOver.some(({ refusal }) => isTold(refusal))
          ? "keptOut"
          : "noCandidate"
      );
      continue;
    }
    const { card, availability, roles } = pick;
    lines.push({ card, availability, fills: fillsOf(roles, gaps) });
    left = left.filter((candidate) => candidate !== pick);
    projected = withCard(projected, pick.card);
  }

  return {
    ...completionOutcomeOf({ deck, projected, bracket, landSlots }),
    openSlots,
    landSlots,
    lines,
    slotsLeft: openSlots - landSlots - lines.length,
    shortfalls: openJobsOf(projected, bracket).map(({ slot, missing }) => ({
      role: slot,
      missing,
      because: withoutCandidate.get(slot) ?? "noSlot",
    })),
    drops: dropsOf(refused),
  };
}

/**
 * The nonland candidates with a job. A reversible printing has no type line of its own
 * (https://scryfall.com/docs/api/layouts, read 2026-12-14), which the deck's rules need: it is
 * skipped.
 */
function rankable(
  pool: readonly CompletionCandidate[],
  deck: Deck
): readonly RankedCandidate[] {
  return pool
    .filter(({ card }) => Boolean(card.type_line))
    .map((candidate) => ({
      ...candidate,
      roles: slotRolesOf(candidate.card).filter((match) =>
        worksIn(match, deck)
      ),
    }))
    .filter(
      ({ card, roles }) =>
        roles.length > 0 && landShapeOf(makeDeckCard(card)).kind !== "land"
    );
}

/** The job furthest from its minimum in proportion; the guide's order settles equal shares. */
function widestGap(
  gaps: readonly JobGap[],
  excluded: ReadonlyMap<SlotRole, unknown>
): JobGap | undefined {
  return gaps
    .filter(({ slot }) => !excluded.has(slot))
    .toSorted((a, b) => b.missing / b.min - a.missing / a.min)[0];
}

/** Where the proposal stands when a slot is filled. */
interface PickContext extends RankingContext {
  readonly heldBack: readonly HeldBackCard[];
}

/** The card a slot gets, if any, and the cards ranked above it that a rule refused. */
interface PickSearch {
  readonly pick: RankedCandidate | undefined;
  readonly passedOver: readonly RefusedCard[];
}

/**
 * The best legal card for a job (5.2). The one check that refuses a card also gives its reason, so
 * the two cannot disagree.
 */
function bestCandidate(
  candidates: readonly RankedCandidate[],
  context: PickContext
): PickSearch {
  const passedOver: RefusedCard[] = [];
  for (const candidate of rankedForJob(candidates, context)) {
    const { card, availability } = candidate;
    const refusal = refusalOf(card, context);
    if (refusal === null) return { pick: candidate, passedOver };
    passedOver.push({ card, availability, job: context.gap.slot, refusal });
  }
  return { pick: undefined, passedOver };
}

/** The cards of the pool a lookup found in a combo, as refusals, in the order they were found. */
function comboPiecesIn(
  candidates: readonly RankedCandidate[],
  heldBack: readonly HeldBackCard[]
): RefusedCard[] {
  return heldBack.flatMap((held) => {
    const piece = candidates.find(({ card }) => card.name === held.name);
    const job = piece?.roles[0]?.role;
    return piece === undefined || job === undefined
      ? []
      : [
          {
            card: piece.card,
            availability: piece.availability,
            job,
            refusal: { rule: "twoCardCombo", with: held.with },
          },
        ];
  });
}

/** The first rule that keeps the card out: the deck's and the bracket's, then a known combo. */
function refusalOf(
  card: ScryfallCard,
  { deck, bracket, heldBack }: PickContext
): CompletionRefusal | null {
  const refusal = candidateRefusal(card, deck, bracket);
  if (refusal !== null) return refusal;
  const held = heldBack.find(({ name }) => name === card.name);
  return held ? { rule: "twoCardCombo", with: held.with } : null;
}

/** How many lands the deck lacks to reach its bracket's minimum. */
function missingLands(deck: Deck, bracket: BracketLevel): number {
  return (
    roleGaps(deckRolesOf(deck), bracket).find(({ slot }) => slot === "lands")
      ?.missing ?? 0
  );
}

const openJobsOf = (deck: Deck, bracket: BracketLevel): readonly JobGap[] =>
  openJobs(jobGaps(deckRolesOf(deck), bracket));
