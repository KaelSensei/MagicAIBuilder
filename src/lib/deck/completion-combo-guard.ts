/**
 * Keeps a completion proposal from building a two-card infinite combo below Bracket 4
 * (I-76 slice 6, requirement 4.3).
 *
 * Deck building. The lookup is passed in, so this file holds the rule only. Brackets 1 to 3 allow no
 * two-card combo (`BRACKET_DEFINITIONS`). A lookup that fails never reads as "no combos" (1.4).
 *
 * The alternatives are looked up together with the deck and every proposed card, so whatever the
 * player swaps in, the cards kept hold no two-card combo that Commander Spellbook knows.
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
import type { HeldBackCard } from "./completion-drops";
import { playedDeckCards } from "./played-deck-cards";
import {
  proposeCompletion,
  type CompletionAlternative,
  type CompletionCandidate,
  type CompletionInput,
  type CompletionLine,
  type CompletionProposal,
} from "./propose-completion";
import type { Deck } from "./types";

/**
 * Lookups the proposed cards may cost, before the one for their alternatives. Product choice: a
 * replacement can itself make a combo, and Commander Spellbook asks for sparse use
 * (`SPELLBOOK_CALLS_PER_WINDOW`).
 */
const MAX_LOOKUPS = 3;

/** What the guard reads of a card. */
type NamedCard = Pick<CompletionCandidate, "card">;

/** The combos a list holds, or null when the lookup failed. */
export type CombosOfList = (
  list: DeckComboQuery
) => Promise<readonly Pick<Combo, "cards" | "isInfinite">[] | null>;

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
 * Proposes cards and their alternatives, leaving out those that finish a two-card infinite combo.
 *
 * @param input - the deck, its bracket and the pool, as `proposeCompletion` takes them
 * @param combosOf - looks a card list up; called four times at most
 */
export async function proposeWithoutCombos(
  input: CompletionInput,
  combosOf: CombosOfList
): Promise<CheckedProposal> {
  if (BRACKET_DEFINITIONS[input.bracket].twoCardCombos === "unrestricted")
    return {
      proposal: proposeCompletion(input),
      combos: { state: "allowed", heldBack: [] },
    };

  const heldBack: HeldBackCard[] = [];
  let proposal = proposeCompletion(input);
  for (let lookups = 0; lookups < MAX_LOOKUPS; lookups += 1) {
    if (proposal.lines.length === 0)
      return { proposal, combos: { state: "checked", heldBack } };
    // Each lookup depends on what the one before it held back.
    const combos = await combosOf(listOf(input.deck, proposal.lines));
    if (combos === null) break;
    const found = comboPieces(combos, proposal.lines);
    if (found.length === 0)
      return withoutComboAlternatives(input.deck, proposal, {
        heldBack,
        combosOf,
      });

    heldBack.push(...uniqueByName(found));
    proposal = proposeCompletion({ ...input, heldBack });
  }
  return { proposal, combos: { state: "notChecked", heldBack } };
}

/**
 * The cards that would finish a two-card infinite combo below Bracket 4, looked up again when they
 * are written (4.3). One lookup.
 *
 * @param deck - the deck they join, judged at its target bracket
 * @param cards - the cards about to be written; of a pair, the last is named
 * @param combosOf - looks a card list up
 * @returns the names of those cards; null when the lookup failed, which never reads as "no combos"
 */
export async function comboPiecesAmong(
  deck: Deck,
  cards: readonly NamedCard[],
  combosOf: CombosOfList
): Promise<readonly string[] | null> {
  const { twoCardCombos } = BRACKET_DEFINITIONS[deck.targetBracket];
  if (twoCardCombos === "unrestricted" || cards.length === 0) return [];
  const combos = await combosOf(listOf(deck, cards));
  return combos && comboPieces(combos, cards).map(({ name }) => name);
}

/**
 * The cards of which each, added alone, finishes a two-card infinite combo with a card of the deck
 * (4.3). One lookup for all of them; a pair made of two of these cards is left aside, since only one
 * is ever added.
 *
 * @param deck - the deck one of them joins, judged at its target bracket
 * @returns the pieces, each with its partner; null when the lookup failed
 */
export async function comboPiecesAlone(
  deck: Deck,
  cards: readonly NamedCard[],
  combosOf: CombosOfList
): Promise<readonly HeldBackCard[] | null> {
  const { twoCardCombos } = BRACKET_DEFINITIONS[deck.targetBracket];
  if (twoCardCombos === "unrestricted" || cards.length === 0) return [];
  const combos = await combosOf(listOf(deck, cards));
  if (combos === null) return null;
  const offered = new Set(cards.map(({ card }) => oracleNameKey(card.name)));
  return uniqueByName(
    cards
      .flatMap((card) => comboPieces(combos, [card]))
      .filter((piece) => !offered.has(oracleNameKey(piece.with)))
  );
}

/** A checked proposal, without the alternatives that would bring a combo in. */
async function withoutComboAlternatives(
  deck: Deck,
  proposal: CompletionProposal,
  {
    heldBack,
    combosOf,
  }: Pick<CompletionCombos, "heldBack"> & { readonly combosOf: CombosOfList }
): Promise<CheckedProposal> {
  const offered = alternativesIn(proposal.lines);
  if (offered.length === 0)
    return { proposal, combos: { state: "checked", heldBack } };
  // The alternatives come last, so of a pair it is always one of them that goes.
  const cards = [...proposal.lines, ...offered];
  const combos = await combosOf(listOf(deck, cards));
  if (combos === null)
    return { proposal, combos: { state: "notChecked", heldBack } };

  const pieces = new Set(comboPieces(combos, cards).map(({ name }) => name));
  const lines = proposal.lines.map((line) => ({
    ...line,
    alternatives: line.alternatives.filter(
      ({ card }) => !pieces.has(card.name)
    ),
  }));
  return {
    proposal: { ...proposal, lines },
    combos: { state: "checked", heldBack },
  };
}

/** Every alternative once: several slots may offer the same card. */
export function alternativesIn(
  lines: readonly CompletionLine[]
): readonly CompletionAlternative[] {
  const byId = new Map(
    lines
      .flatMap(({ alternatives }) => alternatives)
      .map((alternative) => [alternative.card.id, alternative])
  );
  return [...byId.values()];
}

/** For each two-card combo of a lookup, the last of these cards that it needs. */
function comboPieces(
  combos: readonly Pick<Combo, "cards" | "isInfinite">[],
  cards: readonly NamedCard[]
): readonly HeldBackCard[] {
  return combos.filter(isTwoCardInfiniteCombo).flatMap((combo) => {
    const held = heldBackBy(combo.cards, cards);
    return held === undefined ? [] : [held];
  });
}

/** The deck as it would be played with these cards. */
function listOf(deck: Deck, added: readonly NamedCard[]): DeckComboQuery {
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
      ...added.map(({ card }) => card.name),
    ],
  };
}

/** The last of these cards in a pair; nothing when the deck already holds both. */
function heldBackBy(
  pair: readonly string[],
  cards: readonly NamedCard[]
): HeldBackCard | undefined {
  const keys = new Set(pair.map(oracleNameKey));
  const last = cards.findLast(({ card }) => keys.has(oracleNameKey(card.name)));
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
