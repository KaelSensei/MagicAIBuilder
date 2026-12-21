/**
 * Whether a card may be proposed for a Commander deck at a target bracket, and the rule that
 * refuses it when not (I-76 slice 3, requirements 4.1, 4.2, 4.5 and 4.6).
 *
 * Format-rules context (still under `lib/deck`, see architecture.md), pure. The completion
 * of a deck calls it (`propose-completion.ts`); the AI copilot's pool (I-02 slice 9) will.
 *
 * It judges one more copy of the card beside the deck as it stands; it never judges the deck's own
 * cards, which are the player's choices. Not responsible for: two-card combos (I-76 slice 6),
 * ranking, or what the player owns. A companion whose condition the code cannot check
 * (`CompanionCondition` "custom") refuses nothing, as in the editor.
 *
 * @module deck/legal-candidate
 */
import { permanentFastManaIn } from "./bracket-floor";
import {
  BRACKET_DEFINITIONS,
  type BracketLevel,
} from "@/lib/constants/brackets";
import { oracleNameKey } from "@/lib/collection/owned-oracle-names";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  extraTurnCards,
  massLandDenialCards,
} from "./bracket-restriction-cards";
import {
  commandZoneExceptions,
  isOutsideDeckIdentity,
  scryfallIdentityCard,
} from "./color-identity";
import {
  detectCompanionConditionFromDeckCard,
  validateCompanionCondition,
} from "./companion";
import { isCountedZone } from "./counted-copies";
import { deckCopyLimit } from "./multiples";
import { playedDeckCards } from "./played-deck-cards";
import type { Deck } from "./types";

/** The parts of a deck a candidate is judged against. */
export type CandidateDeck = Pick<
  Deck,
  "commander" | "partner" | "companion" | "cards" | "format"
>;

/**
 * The rule that keeps a card out of the proposals.
 *
 * - `noCommander`: the deck has no commander, so no colours to judge by (2.1).
 * - `notLegal`: Scryfall does not call it legal in Commander: banned, not legal or not known.
 * - `colorIdentity`: outside the command zone's colours (CR 903.5c), with no rulebreaker exception.
 * - `copyLimit`: the deck holds `limit` copies, all the rules allow (CR 903.5b).
 * - `gameChangerLimit`: the deck holds the `limit` Game Changers of its target bracket, or more.
 * - `permanentFastManaLimit`: the same for the Permanent Fast Mana among them.
 * - `extraTurns`: below Bracket 4; `massLandDenial`: below Bracket 5, by our Oracle-text wordings.
 *   Conservative: below Bracket 4 the official table only asks for no intent to take several.
 * - `companion`: it breaks the companion's condition (CR 702.139a).
 */
export type CandidateRefusal =
  | {
      readonly rule:
        | "noCommander"
        | "notLegal"
        | "colorIdentity"
        | "extraTurns"
        | "massLandDenial"
        | "companion";
    }
  | {
      readonly rule:
        "copyLimit" | "gameChangerLimit" | "permanentFastManaLimit";
      readonly limit: number;
    };

/**
 * The first rule that refuses one more copy of the card, in the order of {@link CandidateRefusal}.
 *
 * @param card - a printing as Scryfall sent it: its `legalities` and `game_changer` are read, never
 *   the flags a browser stored on a deck row
 * @param deck - the deck being completed; its Considering rows hold no copy
 * @param bracket - the target bracket
 * @returns the refusal, or null when the card may be proposed
 */
export function candidateRefusal(
  card: ScryfallCard,
  deck: CandidateDeck,
  bracket: BracketLevel
): CandidateRefusal | null {
  if (!deck.commander) return { rule: "noCommander" };
  if (card.legalities?.commander !== "legal") return { rule: "notLegal" };
  if (isOutsideCommandZone(card, deck)) return { rule: "colorIdentity" };
  return (
    copyLimitRefusal(card, deck) ??
    bracketRefusal(card, deck, bracket) ??
    companionRefusal(card, deck)
  );
}

/**
 * Whether the card may be proposed: no rule of {@link candidateRefusal} refuses it.
 *
 * @param card - a printing as Scryfall sent it
 * @param deck - the deck being completed
 * @param bracket - the target bracket
 */
export function isLegalCandidate(
  card: ScryfallCard,
  deck: CandidateDeck,
  bracket: BracketLevel
): boolean {
  return candidateRefusal(card, deck, bracket) === null;
}

function isOutsideCommandZone(
  card: ScryfallCard,
  deck: CandidateDeck
): boolean {
  const colors = new Set([
    ...(deck.commander?.colorIdentity ?? []),
    ...(deck.partner?.colorIdentity ?? []),
  ]);
  return isOutsideDeckIdentity(
    { colors, exceptions: commandZoneExceptions(deck) },
    scryfallIdentityCard(card)
  );
}

/**
 * Counts the sideboard, as the routes that save a card do (CR 100.4a), so that no proposed card is
 * refused on "Add"; and the companion, since completion never proposes the player's companion (2.1).
 */
function copyLimitRefusal(
  card: ScryfallCard,
  deck: CandidateDeck
): CandidateRefusal | null {
  const limit = deckCopyLimit(
    {
      name: card.name,
      typeLine: card.type_line,
      oracleText: oracleTextOf(card),
    },
    { format: deck.format, exceptions: commandZoneExceptions(deck) }
  );
  const cardKey = oracleNameKey(card.name);
  const held = [
    deck.commander,
    deck.partner,
    deck.companion,
    ...deck.cards.filter(({ zone }) => isCountedZone(zone)),
  ].reduce(
    (copies, row) =>
      row && oracleNameKey(row.name) === cardKey
        ? copies + row.quantity
        : copies,
    0
  );
  return held < limit ? null : { rule: "copyLimit", limit };
}

function bracketRefusal(
  card: ScryfallCard,
  deck: CandidateDeck,
  bracket: BracketLevel
): CandidateRefusal | null {
  const rules = BRACKET_DEFINITIONS[bracket];
  if (card.game_changer === true) {
    const changers = playedDeckCards(deck).filter((row) => row.isGameChanger);
    const held = changers.length;
    const limit = rules.maxGameChangers;
    if (held >= limit) return { rule: "gameChangerLimit", limit };
    const fastManaLimit = rules.maxPermanentFastMana;
    if (
      permanentFastManaIn([card.name]).length > 0 &&
      permanentFastManaIn(changers.map((row) => row.name)).length >=
        fastManaLimit
    ) {
      return { rule: "permanentFastManaLimit", limit: fastManaLimit };
    }
  }
  const worded = [{ name: card.name, oracleText: oracleTextOf(card) }];
  if (
    rules.extraTurns !== "unrestricted" &&
    extraTurnCards(worded).length > 0
  ) {
    return { rule: "extraTurns" };
  }
  if (
    rules.massLandDenial === "none" &&
    massLandDenialCards(worded).length > 0
  ) {
    return { rule: "massLandDenial" };
  }
  return null;
}

/** Judges the card alone: a card the player chose that already breaks the condition is theirs. */
function companionRefusal(
  card: ScryfallCard,
  deck: CandidateDeck
): CandidateRefusal | null {
  if (!deck.companion) return null;
  const condition = detectCompanionConditionFromDeckCard(deck.companion);
  if (condition === null) return null;
  const candidate = {
    name: card.name,
    typeLine: card.type_line,
    cmc: card.cmc,
    colorIdentity: card.color_identity,
    quantity: 1,
    zone: "main",
  } as const;
  return validateCompanionCondition(condition, [candidate], null, null).valid
    ? null
    : { rule: "companion" };
}

/** The whole card's Oracle text: Scryfall puts a multi-face card's text on its faces. */
function oracleTextOf(card: ScryfallCard): string {
  return (
    card.oracle_text ??
    (card.card_faces ?? []).map((face) => face.oracle_text ?? "").join("\n")
  );
}
