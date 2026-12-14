/**
 * Keeps a completion proposal from building a two-card infinite combo below Bracket 4
 * (I-76 slice 6, requirement 4.3).
 *
 * Deck building. The lookup is passed in, so this file holds the rule only. Bracket 3 allows such a
 * combo from turn 6 (`BRACKET_DEFINITIONS`), but a list does not show the turn, so it is held back
 * there too, as the requirement says. A lookup that fails never reads as "no combos" (1.4).
 *
 * @module deck/completion-combo-guard
 */
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import { BRACKET_DEFINITIONS } from "@/lib/constants/brackets";
import {
  isTwoCardInfiniteCombo,
  type Combo,
  type DeckComboQuery,
} from "@/modules/combos";
import { playedDeckCards } from "./played-deck-cards";
import {
  proposeCompletion,
  type CompletionInput,
  type CompletionLine,
  type CompletionProposal,
} from "./propose-completion";
import type { Deck } from "./types";

/**
 * Lookups one proposal may cost. Product choice: a replacement can itself make a combo, and
 * Commander Spellbook asks for sparse use (`SPELLBOOK_CALLS_PER_WINDOW`).
 */
const MAX_LOOKUPS = 3;

/** The combos a list holds, or null when the lookup failed. */
export type CombosOfList = (
  list: DeckComboQuery
) => Promise<readonly Pick<Combo, "cards" | "isInfinite">[] | null>;

/** An owned card left out of the proposal, and the card it makes a combo with. */
export interface HeldBackCard {
  readonly name: string;
  readonly with: string;
}

/** What is known of the proposal's two-card combos. */
export interface CompletionCombos {
  /** `allowed`: the bracket has no such limit, nothing was looked up. */
  readonly state: "allowed" | "checked" | "notChecked";
  readonly heldBack: readonly HeldBackCard[];
}

/** A proposal and its combo check. */
export interface CheckedProposal {
  readonly proposal: CompletionProposal;
  readonly combos: CompletionCombos;
}

/**
 * Proposes cards, leaving out those that finish a two-card infinite combo.
 *
 * @param input - the deck, its bracket and the pool, as `proposeCompletion` takes them
 * @param combosOf - looks a card list up; called three times at most
 */
export async function proposeWithoutCombos(
  input: CompletionInput,
  combosOf: CombosOfList
): Promise<CheckedProposal> {
  if (BRACKET_DEFINITIONS[input.bracket].twoCardCombos.kind === "unrestricted")
    return {
      proposal: proposeCompletion(input),
      combos: { state: "allowed", heldBack: [] },
    };

  const heldBack: HeldBackCard[] = [];
  let pool = input.pool;
  let proposal = proposeCompletion(input);
  for (let lookups = 0; lookups < MAX_LOOKUPS; lookups += 1) {
    if (proposal.lines.length === 0)
      return { proposal, combos: { state: "checked", heldBack } };
    // Each lookup depends on what the one before it held back.
    const combos = await combosOf(listOf(input.deck, proposal.lines));
    if (combos === null) break;
    const found = combos.filter(isTwoCardInfiniteCombo).flatMap(({ cards }) => {
      const held = heldBackBy(cards, proposal.lines);
      return held === undefined ? [] : [held];
    });
    if (found.length === 0)
      return { proposal, combos: { state: "checked", heldBack } };

    heldBack.push(...uniqueByName(found));
    const refused = new Set(found.map(({ name }) => name));
    pool = pool.filter(({ card }) => !refused.has(card.name));
    proposal = proposeCompletion({ ...input, pool });
  }
  return { proposal, combos: { state: "notChecked", heldBack } };
}

/** The deck as it would be played with the proposed cards. */
function listOf(deck: Deck, lines: readonly CompletionLine[]): DeckComboQuery {
  const commanders = [deck.commander, deck.partner].flatMap((card) =>
    card ? [card.name] : []
  );
  const inCommandZone = new Set(commanders);
  return {
    commanders,
    main: [
      ...playedDeckCards(deck)
        .map(({ name }) => name)
        .filter((name) => !inCommandZone.has(name)),
      ...lines.map(({ card }) => card.name),
    ],
  };
}

/** The last proposed card of a pair; nothing when the deck already holds both. */
function heldBackBy(
  pair: readonly string[],
  lines: readonly CompletionLine[]
): HeldBackCard | undefined {
  const keys = pair.map(oracleNameKey);
  const last = lines.findLast(({ card }) =>
    keys.includes(oracleNameKey(card.name))
  );
  if (last === undefined) return undefined;
  const { name } = last.card;
  const partner = pair.find(
    (card) => oracleNameKey(card) !== oracleNameKey(name)
  );
  return partner === undefined ? undefined : { name, with: partner };
}

function uniqueByName(cards: readonly HeldBackCard[]): readonly HeldBackCard[] {
  return [...new Map(cards.map((card) => [card.name, card])).values()];
}
