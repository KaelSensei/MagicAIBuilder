/**
 * Owned cards that do the same job as one card the player lacks (I-76 slice 10, requirements 9.1,
 * 9.2 and 9.4; ranked by the fixed rules of D-88, no model).
 *
 * Deck building, pure but for the combo lookup it is given. It is the completion's engine on one
 * slot: the same jobs (`slot-roles.ts`), the same rules (`refusalOf`) and the same ranking
 * (`rankedForDeck`), on the deck without the card replaced. "The same job" means that both cards'
 * texts match the same job, and nothing more: it does not say that one is as good as the other.
 *
 * Left for later, with their own data: route roles (I-65) and whether an owned copy is free
 * (slice 11). Not responsible for: whether the player owns the card replaced, or writing the swap
 * (`substitute-change-set.ts`).
 *
 * @module deck/propose-substitute
 */
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import { BRACKET_DEFINITIONS } from "@/lib/constants/brackets";
import {
  comboPiecesAlone,
  type CombosOfList,
  type CompletionCombos,
} from "./completion-combo-guard";
import {
  dropsOf,
  type CompletionDrops,
  type HeldBackCard,
  type RefusedCard,
} from "./completion-drops";
import { deckRolesOf, jobGaps, jobsOfRow, openJobs } from "./completion-jobs";
import { rankedForDeck, type RankedCandidate } from "./completion-ranking";
import { worksIn } from "./cost-reducer-colours";
import {
  rankable,
  refusalOf,
  type CompletionCandidate,
  type RefusalContext,
} from "./propose-completion";
import type { SlotRoleMatch } from "./slot-roles";
import type { Deck, DeckCard } from "./types";

/** Bump when the cards proposed change, so an applied swap names the rule it used (5.4). */
export const SUBSTITUTE_RULE_VERSION = 1;

/** Most cards offered (9.2). */
const MAX_SUBSTITUTES = 3;

/** How far a substitute's mana value may be, unless every legal card is further (9.1). */
const MANA_VALUE_RANGE = 1;

/** Lookups one proposal may cost: a card that comes up instead of a combo piece can be one too. */
const MAX_LOOKUPS = 3;

/** An owned card and the jobs of the replaced card it does too, each with its own text. */
export interface Substitute extends CompletionCandidate {
  readonly sharedJobs: readonly SlotRoleMatch[];
}

/** What may take the place of one card. */
export interface SubstituteProposal {
  /** The jobs the replaced card does in this deck; none for a land or a wording not recognised. */
  readonly jobs: readonly SlotRoleMatch[];
  /** Best first. */
  readonly substitutes: readonly Substitute[];
  /** The owned cards that do one of the jobs and that a rule kept out. */
  readonly drops: CompletionDrops;
}

/** A proposal and its combo check. */
export interface CheckedSubstitutes {
  readonly proposal: SubstituteProposal;
  readonly combos: CompletionCombos;
}

/** What a proposal is made from. */
export interface SubstituteInput {
  /** A Commander deck with its commander, the replaced card included. */
  readonly deck: Deck;
  /** The row to replace: a card of the main deck. */
  readonly missing: DeckCard;
  readonly pool: readonly CompletionCandidate[];
}

/** The jobs a card of the deck does there. */
export function jobsInDeck(
  row: DeckCard,
  deck: Deck
): readonly SlotRoleMatch[] {
  return jobsOfRow(row).filter((match) => worksIn(match, deck));
}

/** The deck with one copy of the row taken out: the room its substitute gets. */
export function withoutOneCopy(deck: Deck, cardId: string): Deck {
  return {
    ...deck,
    cards: deck.cards.flatMap((row) => {
      if (row.id !== cardId) return [row];
      return row.quantity > 1 ? [{ ...row, quantity: row.quantity - 1 }] : [];
    }),
  };
}

/**
 * Proposes up to three substitutes, without those that finish a two-card infinite combo.
 *
 * @param combosOf - looks a card list up; called three times at most
 */
export async function proposeSubstitutes(
  { deck, missing, pool }: SubstituteInput,
  combosOf: CombosOfList
): Promise<CheckedSubstitutes> {
  const slot: OpenSlot = {
    deck: withoutOneCopy(deck, missing.id),
    missing,
    jobs: jobsInDeck(missing, deck),
    pool,
  };
  const heldBack: HeldBackCard[] = [];
  let proposal = proposeFor(slot, heldBack);
  if (BRACKET_DEFINITIONS[deck.targetBracket].twoCardCombos === "unrestricted")
    return { proposal, combos: { state: "allowed", heldBack } };

  for (let lookups = 0; lookups < MAX_LOOKUPS; lookups += 1) {
    const { substitutes } = proposal;
    // Each lookup depends on what the one before it held back.
    const pieces = await comboPiecesAlone(slot.deck, substitutes, combosOf);
    if (pieces === null) break;
    if (pieces.length === 0)
      return { proposal, combos: { state: "checked", heldBack } };
    heldBack.push(...pieces);
    proposal = proposeFor(slot, heldBack);
  }
  return { proposal, combos: { state: "notChecked", heldBack } };
}

/** The place a replaced card leaves. */
interface OpenSlot extends Pick<SubstituteInput, "missing" | "pool"> {
  /** The deck without the replaced copy. */
  readonly deck: Deck;
  readonly jobs: readonly SlotRoleMatch[];
}

/** A card of the pool with the replaced card's jobs it does. */
type Candidate = RankedCandidate & Pick<Substitute, "sharedJobs">;

function proposeFor(
  slot: OpenSlot,
  heldBack: readonly HeldBackCard[]
): SubstituteProposal {
  const { deck, missing, jobs } = slot;
  const rules = { deck, bracket: deck.targetBracket, heldBack };
  const [close, far] = byManaValue(rankedCandidates(slot), missing.cmc);
  const closest = pickLegal(close, rules);
  const further =
    closest.substitutes.length === 0 ? pickLegal(far, rules) : NOTHING;
  return {
    jobs,
    substitutes: [...closest.substitutes, ...further.substitutes],
    drops: dropsOf([...closest.refused, ...further.refused]),
  };
}

/** Shared jobs first, then the completion's own order (9.2, 5.2). */
function rankedCandidates({
  deck,
  missing,
  jobs,
  pool,
}: OpenSlot): readonly Candidate[] {
  const wanted = new Set(jobs.map(({ role }) => role));
  const missingKey = oracleNameKey(missing.name);
  const bracket = deck.targetBracket;
  const candidates = rankable(pool, deck)
    .map((candidate) => ({
      ...candidate,
      sharedJobs: candidate.roles.filter(({ role }) => wanted.has(role)),
    }))
    .filter(
      ({ card, sharedJobs }) =>
        sharedJobs.length > 0 && oracleNameKey(card.name) !== missingKey
    );
  return rankedForDeck(candidates, {
    deck,
    bracket,
    gaps: openJobs(jobGaps(deckRolesOf(deck), bracket)),
  }).toSorted((a, b) => b.sharedJobs.length - a.sharedJobs.length);
}

/** The cards within reach of a mana value, then the others, each in the order given. */
function byManaValue(
  candidates: readonly Candidate[],
  manaValue: number
): readonly [close: readonly Candidate[], far: readonly Candidate[]] {
  const isClose = ({ card }: Candidate) =>
    Math.abs(card.cmc - manaValue) <= MANA_VALUE_RANGE;
  return [
    candidates.filter(isClose),
    candidates.filter((candidate) => !isClose(candidate)),
  ];
}

/** The best legal cards, and the ones ranked above them that a rule refused. */
interface LegalPicks {
  readonly substitutes: readonly Substitute[];
  readonly refused: readonly RefusedCard[];
}

const NOTHING: LegalPicks = { substitutes: [], refused: [] };

function pickLegal(
  ranked: readonly Candidate[],
  rules: RefusalContext
): LegalPicks {
  const substitutes: Substitute[] = [];
  const refused: RefusedCard[] = [];
  for (const { card, availability, sharedJobs } of ranked) {
    if (substitutes.length === MAX_SUBSTITUTES) break;
    const refusal = refusalOf(card, rules);
    const [shared] = sharedJobs;
    if (refusal === null) substitutes.push({ card, availability, sharedJobs });
    else if (shared !== undefined)
      refused.push({ card, availability, job: shared.role, refusal });
  }
  return { substitutes, refused };
}
