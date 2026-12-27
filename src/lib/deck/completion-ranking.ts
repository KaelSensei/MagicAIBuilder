/**
 * The order in which owned cards are tried for a job of the deck (I-76 requirement 5.2).
 *
 * Deck building, pure. Each step breaks the ties of the one before: availability, missing jobs done,
 * curve, colour demand, then name and ID, so the order never depends on the pool's.
 *
 * Not responsible for: which jobs are open, or whether a card may be proposed at all
 * (`propose-completion.ts`, `legal-candidate.ts`).
 *
 * @module deck/completion-ranking
 */
import type { OwnedPoolAvailability } from "@/lib/collection/owned-pool";
import type { BracketLevel } from "@/lib/constants/brackets";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { compareCodeUnits } from "@/lib/text/code-unit-order";
import { averageManaValue } from "./average-mana-value";
import { castableCosts } from "./cost-demand";
import type { PipColor } from "./mana-alignment";
import { playedDeckCards } from "./played-deck-cards";
import { AVERAGE_MANA_VALUE } from "./role-targets";
import type { SlotRole, SlotRoleMatch } from "./slot-roles";
import {
  sourceTargetsByColour,
  type ColourSourceTarget,
  type SpellCost,
} from "./source-targets";
import { makeDeckCard } from "./store-card-faces";
import type { Deck, DeckCard } from "./types";

/** An owned card and the jobs it does. */
export interface RankedCandidate {
  readonly card: ScryfallCard;
  readonly availability: OwnedPoolAvailability;
  readonly roles: readonly SlotRoleMatch[];
}

/** The deck cards are ranked for, its bracket and its open jobs. */
export interface DeckRankingContext {
  readonly deck: Deck;
  readonly bracket: BracketLevel;
  readonly gaps: readonly { readonly slot: SlotRole }[];
}

/** What the cards are ranked for: the deck so far, its bracket and its open jobs. */
export interface RankingContext extends DeckRankingContext {
  /** The job the slot is for. */
  readonly gap: { readonly slot: SlotRole };
}

const AVAILABILITY_RANK: Readonly<Record<OwnedPoolAvailability, number>> = {
  considering: 0,
  ownedMayBeInAnotherDeck: 1,
};

/**
 * The cards that do a job, best first.
 *
 * @param candidates - owned cards with their jobs, in any order
 * @param context - the job, and the deck it is ranked for
 */
export function rankedForJob(
  candidates: readonly RankedCandidate[],
  { gap, ...context }: RankingContext
): readonly RankedCandidate[] {
  return rankedForDeck(
    candidates.filter(({ roles }) =>
      roles.some(({ role }) => role === gap.slot)
    ),
    context
  );
}

/**
 * Cards of any job, best first for this deck.
 *
 * @param candidates - owned cards with their jobs, in any order
 */
export function rankedForDeck<Candidate extends RankedCandidate>(
  candidates: readonly Candidate[],
  { deck, bracket, gaps }: DeckRankingContext
): readonly Candidate[] {
  const missing = new Set(gaps.map(({ slot }) => slot));
  // The deck's own targets once per pick; each candidate is then read alone against them.
  const targets = deckSourceTargets(deck);
  return candidates
    .map((candidate) => {
      const row = makeDeckCard(candidate.card);
      return {
        candidate,
        availability: AVAILABILITY_RANK[candidate.availability],
        jobs: candidate.roles.filter(({ role }) => missing.has(role)).length,
        curve: curveDistance(withCard(deck, candidate.card, row), bracket),
        raises: Number(raisesASourceTarget(row, targets)),
      };
    })
    .toSorted(
      (a, b) =>
        a.availability - b.availability ||
        b.jobs - a.jobs ||
        a.curve - b.curve ||
        a.raises - b.raises ||
        compareCodeUnits(a.candidate.card.name, b.candidate.card.name) ||
        compareCodeUnits(a.candidate.card.id, b.candidate.card.id)
    )
    .map(({ candidate }) => candidate);
}

/**
 * The deck with the card added.
 *
 * @param row - the card as its deck row would be stored, when already built
 */
export function withCard(
  deck: Deck,
  card: ScryfallCard,
  row: DeckCard = makeDeckCard(card)
): Deck {
  const added = { ...row, isGameChanger: card.game_changer === true };
  return { ...deck, cards: [...deck.cards, added] };
}

/** How far the deck's average mana value is from the bracket's range; 0 inside it. */
function curveDistance(deck: Deck, bracket: BracketLevel): number {
  const average = averageManaValue(deck.cards);
  const { min, max } = AVERAGE_MANA_VALUE[bracket];
  return Math.max(0, min - average, average - max);
}

/**
 * I-58's source target of each colour the deck's played cards, commander included, ask for. These
 * are the wizard's targets (`source-targets.ts`), which read an X as 0; the Mana base check's
 * (`colour-source-targets.ts`) leave such a cost out, so the two can differ on an X spell.
 */
function deckSourceTargets(
  deck: Deck
): ReadonlyMap<PipColor, ColourSourceTarget> {
  return sourceTargetsByColour(playedDeckCards(deck).flatMap(castableSpells));
}

/**
 * One spell per half a player can cast: a split or adventure card's halves are cast apart, so
 * each is its own spell, as the Mana base check reads them (`castableCosts`).
 */
function castableSpells({
  name,
  manaCost,
}: Pick<DeckCard, "name" | "manaCost">): readonly SpellCost[] {
  return castableCosts(manaCost).map((half) => ({ name, manaCost: half }));
}

/**
 * True when the card would need more sources of some colour than the deck already does. A colour
 * is set by its most demanding spell, so the card alone, against the deck's targets, decides it.
 * A colour the deck asked for nothing of counts as raised.
 */
function raisesASourceTarget(
  card: Pick<DeckCard, "name" | "manaCost">,
  targets: ReadonlyMap<PipColor, ColourSourceTarget>
): boolean {
  return [...sourceTargetsByColour(castableSpells(card))].some(
    ([colour, { sources }]) => sources > (targets.get(colour)?.sources ?? 0)
  );
}
