/**
 * Card-data check of an AI-generated Commander deck.
 *
 * The model is asked for a legal list but never trusted with legality. Every
 * name is resolved against Scryfall card data, then checked with the rules the
 * deck editor already applies (colour identity, copy limits, partner pairing,
 * the format's deck size), Scryfall's Commander legality, and commander
 * eligibility (CR 903.3).
 *
 * Policy (I-02 spec, requirement 5.2: reject only what cannot be repaired):
 * - An illegal command zone rejects the build. Choosing another commander is
 *   a deckbuilding decision, not a repair.
 * - An illegal card in the list is removed: unknown name, banned or not legal,
 *   outside the colour identity, a copy beyond the card's limit, or the
 *   commander repeated in the list. A card not legal only because its set is
 *   not out yet is named a preview, with its release day (I-73 3.5).
 * - A Game Changer beyond the requested bracket's limit is removed, the
 *   commanders counted first and the list kept in its order
 *   (`generated-deck-game-changers.ts`, requirement 5.1).
 * - The list is then brought to the exact deck size with basic lands
 *   (`generated-deck-size.ts`).
 * - A rulebreaker commander's exceptions apply (CR 903.5e): a card one admits
 *   stays whatever its colour identity, and a deck with no maximum size keeps
 *   a list longer than 100. Legality is checked first and no exception
 *   reaches it (CR 113.6n).
 * - Every change is returned as a correction so the player sees it.
 *
 * @module ai/generated-deck-legality
 */
import type {
  AICard,
  AIDeckResponse,
  DeckCorrection,
  DeckRemovalCause,
  DeckRemovalReason,
} from "@/app/api/ai/build/types";
import type { BracketLevel } from "@/lib/constants/brackets";
import { fetchInBatches } from "@/lib/deck/batch-fetch";
import {
  isBackground,
  isCommanderEligible,
} from "@/lib/deck/commander-eligibility";
import { deckCopyLimit } from "@/lib/deck/multiples";
import { canPairCommanders, pairingCardOf } from "@/lib/deck/pairing";
import {
  buildScryfallNameIndex,
  normalizeImportedName,
  scryfallCollectionLookupName,
} from "@/lib/scryfall/name-index";
import { isBasicLand } from "@/lib/scryfall/type-line";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  commanderLegalityProblem,
  type LegalityProblem,
} from "./commander-legality-problem";
import {
  commandZoneIdentityOf,
  isOutsideCommandZoneIdentity,
  repairedListSize,
  type CommandZoneIdentity,
} from "./generated-deck-construction";
import { gameChangerSlots } from "./generated-deck-game-changers";
import { fitToDeckSizeCoded, type KeptCard } from "./generated-deck-size";
import { producedColoursOf, sourceNeeds } from "./generated-deck-sources";
import { withCardNamesOnly } from "./model-card-name";
import { describeRejectionRule } from "./rejection-rule";
import { cutCardName } from "./rejection-rule-card-name";
import type { RejectionRule } from "./rejection-rule-code";

/**
 * The outcome of checking a generated deck against card data. A rejection's
 * reasons are English sentences by default, coded rules (`RejectionRule`)
 * from `checkGeneratedDeckLegalityCoded`.
 */
export type GeneratedDeckVerdict<Reason = string> =
  | {
      readonly status: "accepted";
      /** The list after repair: every card resolves and is legal, at the exact deck size. */
      readonly deck: AIDeckResponse;
      /** What changed between the model's list and `deck`, in list order. */
      readonly corrections: readonly DeckCorrection[];
    }
  | { readonly status: "rejected"; readonly reasons: readonly Reason[] };

type Rejected = Extract<
  GeneratedDeckVerdict<RejectionRule>,
  { status: "rejected" }
>;

/** The resolved commander and, when the deck has one, its partner or Background. */
interface CommandZone {
  readonly status: "resolved";
  readonly commander: ScryfallCard;
  readonly partner: ScryfallCard | null;
}
type Resolve = (name: string) => ScryfallCard | undefined;

/** What a generated deck is checked under, beside its card data. */
export interface GeneratedDeckCheck {
  /** Today: whether a not-yet-legal card is a preview depends on it (I-73 3.1) */
  readonly today: Date;
  /** The bracket the player asked for: it caps the Game Changers (I-02 5.1) */
  readonly bracket: BracketLevel;
}

/** The card data a generated deck is checked against, and the day it is read on. */
interface CardData extends GeneratedDeckCheck {
  readonly resolve: Resolve;
}

function rejected(rule: RejectionRule): Rejected {
  return { status: "rejected", reasons: [rule] };
}

function removal(
  name: string,
  quantity: number,
  reason: DeckRemovalReason
): DeckCorrection {
  return { action: "removed", name, quantity, reason };
}

/**
 * Whether the partner may join the commander: a partner ability allows the
 * pair (CR 702.124), and a partner that is not a Background can be a
 * commander on its own (CR 903.3).
 */
function canShareCommandZone(
  commander: ScryfallCard,
  partner: ScryfallCard
): boolean {
  return (
    canPairCommanders(pairingCardOf(commander), pairingCardOf(partner)) &&
    (isBackground(partner) || isCommanderEligible(partner))
  );
}

/** The rule a command-zone card breaks when Scryfall keeps it out of Commander. */
function legalityRule(card: string, problem: LegalityProblem): RejectionRule {
  return problem.reason === "preview"
    ? { code: "preview", params: { card, releasesOn: problem.releasesOn } }
    : { code: problem.reason, params: { card } };
}

/** Why a command-zone card is not legal, or null when it is. */
function commandZoneLegality(
  card: ScryfallCard,
  today: Date
): RejectionRule | null {
  const problem = commanderLegalityProblem(card, today);
  return problem ? legalityRule(card.name, problem) : null;
}

/** Why a resolved commander cannot lead the deck, or null when it can. */
function commanderProblem(
  commander: ScryfallCard,
  today: Date
): RejectionRule | null {
  if (!isCommanderEligible(commander)) {
    return { code: "not_a_commander", params: { card: commander.name } };
  }
  return commandZoneLegality(commander, today);
}

/** Why a resolved partner cannot join the commander, or null when it can. */
function partnerProblem(
  partner: ScryfallCard,
  commander: ScryfallCard,
  today: Date
): RejectionRule | null {
  if (!canShareCommandZone(commander, partner)) {
    return {
      code: "cannot_share_command_zone",
      params: { card: partner.name, commander: commander.name },
    };
  }
  return commandZoneLegality(partner, today);
}

/**
 * Resolves the commander and partner, or rejects a command zone no repair can fix. A name no
 * card has is the model's own, at any length, so it is cut once here and the stream and the log
 * carry the same name; a resolved card's name is Scryfall's.
 */
function resolveCommandZone(
  deck: AIDeckResponse,
  { resolve, today }: CardData
): CommandZone | Rejected {
  const commander = resolve(deck.commander);
  if (!commander) {
    return rejected({
      code: "unknown_commander",
      params: { card: cutCardName(deck.commander.trim()) },
    });
  }
  const commanderIssue = commanderProblem(commander, today);
  if (commanderIssue) return rejected(commanderIssue);

  const partnerName = deck.partner?.trim();
  if (!partnerName) return { status: "resolved", commander, partner: null };
  const partner = resolve(partnerName);
  if (!partner) {
    return rejected({
      code: "unknown_partner",
      params: { card: cutCardName(partnerName) },
    });
  }
  const partnerIssue = partnerProblem(partner, commander, today);
  if (partnerIssue) return rejected(partnerIssue);
  return { status: "resolved", commander, partner };
}

/**
 * What a listed card is checked against: the command zone's identity and
 * rulebreaker exceptions (CR 903.5e), its names, and the day.
 */
interface ListRules {
  readonly identity: CommandZoneIdentity;
  readonly commandZoneNames: ReadonlySet<string>;
  readonly today: Date;
}

// Legality is checked before identity and no exception reaches it (CR 113.6n).
function removalCause(
  card: ScryfallCard,
  { identity, commandZoneNames, today }: ListRules
): DeckRemovalCause | null {
  if (commandZoneNames.has(card.name)) return { reason: "commander_in_list" };
  const problem = commanderLegalityProblem(card, today);
  if (problem) return problem;
  if (isOutsideCommandZoneIdentity(card, identity)) {
    return { reason: "outside_color_identity" };
  }
  return null;
}

/**
 * Keeps the legal copies of each listed card and records every copy removed. A removal names
 * Scryfall's card, except an unknown card's: that name is the model's own, at any length, so it
 * is cut once here, as a rule's is, and the stream carries the same name the wizard shows.
 */
function filterListedCards(
  entries: readonly AICard[],
  commandZone: readonly ScryfallCard[],
  { resolve, today, bracket }: CardData
): {
  readonly kept: readonly KeptCard[];
  /** The card data of each kept entry, in list order */
  readonly keptCards: readonly ScryfallCard[];
  readonly corrections: readonly DeckCorrection[];
} {
  const rules: ListRules = {
    identity: commandZoneIdentityOf(commandZone),
    commandZoneNames: new Set(commandZone.map((card) => card.name)),
    today,
  };
  const slots = gameChangerSlots(bracket, commandZone);
  const copiesByName = new Map<string, number>();
  const kept: KeptCard[] = [];
  const keptCards: ScryfallCard[] = [];
  const corrections: DeckCorrection[] = [];

  for (const entry of entries) {
    const card = resolve(entry.name);
    if (!card) {
      corrections.push(
        removal(cutCardName(entry.name.trim()), entry.quantity, "unknown_card")
      );
      continue;
    }
    const cause = removalCause(card, rules);
    if (cause) {
      corrections.push({
        action: "removed",
        name: card.name,
        quantity: entry.quantity,
        ...cause,
      });
      continue;
    }

    const copiesSoFar = copiesByName.get(card.name) ?? 0;
    const limit = deckCopyLimit(
      {
        name: card.name,
        typeLine: card.type_line,
        oracleText: card.oracle_text,
      },
      { format: "commander", exceptions: rules.identity.exceptions }
    );
    const legalCopies = Math.min(
      entry.quantity,
      Math.max(0, limit - copiesSoFar)
    );
    if (legalCopies < entry.quantity) {
      corrections.push(
        removal(card.name, entry.quantity - legalCopies, "extra_copies")
      );
    }
    // Only the copies the format allows take a Game Changer slot.
    const { admitted: quantity, refusal } = slots.admit(card, legalCopies);
    if (refusal) {
      corrections.push({
        action: "removed",
        name: card.name,
        quantity: legalCopies - quantity,
        ...refusal,
      });
    }
    if (quantity === 0) continue;

    copiesByName.set(card.name, copiesSoFar + quantity);
    kept.push({
      // The front-face name is the one Scryfall's collection lookup resolves.
      card: {
        name: scryfallCollectionLookupName(card.name),
        quantity,
        category: entry.category,
      },
      isBasicLand: isBasicLand(card.type_line),
      producedColours: producedColoursOf(card),
    });
    keptCards.push(card);
  }

  return { kept, keptCards, corrections };
}

/**
 * Checks a generated deck against card data and repairs what can be repaired.
 *
 * @param deck - The model's reply, already past the shape check of `validateGeneratedDeck`
 * @param cardData - Scryfall cards indexed by `buildScryfallNameIndex`
 * @param check - `today` is now, read as its UTC day: a card Scryfall does not
 *   mark legal whose set releases later is removed as a `preview` with its
 *   release day, not as `not_legal` (I-73 3.5)
 * @returns The repaired deck with every correction made, or the reasons it cannot be repaired,
 *   as the English sentences of the server log
 */
export function checkGeneratedDeckLegality(
  deck: AIDeckResponse,
  cardData: ReadonlyMap<string, ScryfallCard>,
  check: GeneratedDeckCheck
): GeneratedDeckVerdict {
  const verdict = checkGeneratedDeckLegalityCoded(deck, cardData, check);
  if (verdict.status === "accepted") return verdict;
  return {
    status: "rejected",
    reasons: verdict.reasons.map((rule) => describeRejectionRule(rule)),
  };
}

/**
 * `checkGeneratedDeckLegality`, with the reasons a deck cannot be repaired as
 * coded rules, so the build stream can carry them.
 *
 * @param deck - The model's reply, already past the shape check of `validateGeneratedDeck`
 * @param cardData - Scryfall cards indexed by `buildScryfallNameIndex`
 * @param check - the bracket the player asked for, and `today`, as in `checkGeneratedDeckLegality`
 * @returns The repaired deck with every correction made, or the rules it breaks
 */
export function checkGeneratedDeckLegalityCoded(
  deck: AIDeckResponse,
  cardData: ReadonlyMap<string, ScryfallCard>,
  check: GeneratedDeckCheck
): GeneratedDeckVerdict<RejectionRule> {
  const data: CardData = {
    ...check,
    resolve: (name) => cardData.get(normalizeImportedName(name)),
  };
  const commandZone = resolveCommandZone(deck, data);
  if (commandZone.status === "rejected") return commandZone;

  const { commander, partner } = commandZone;
  const commandCards = partner ? [commander, partner] : [commander];
  const listed = filterListedCards(deck.cards, commandCards, data);
  const sized = fitToDeckSizeCoded(
    listed.kept,
    repairedListSize(commandCards, listed.kept),
    sourceNeeds(commandCards, listed.keptCards)
  );
  if (sized.status === "rejected") return sized;

  return {
    status: "accepted",
    deck: {
      commander: scryfallCollectionLookupName(commander.name),
      partner: partner ? scryfallCollectionLookupName(partner.name) : null,
      cards: [...sized.cards],
    },
    corrections: [...listed.corrections, ...sized.corrections],
  };
}

/**
 * Resolves every name of a generated deck through Scryfall's collection
 * endpoint, in batches of 75 names, then checks the deck against that data. A
 * printing the model wrote after a name is not read (I-57 requirement 3.4).
 *
 * @param reply - The model's reply, already past the shape check of `validateGeneratedDeck`
 * @param check - The bracket the player asked for, and `today`, the day a
 *   preview card's status is read on (now when absent)
 * @returns The verdict of `checkGeneratedDeckLegalityCoded`: a rejection names coded rules
 * @throws When Scryfall cannot be reached: a deck that was not checked is never accepted
 */
export async function verifyGeneratedDeck(
  reply: AIDeckResponse,
  {
    bracket,
    today = new Date(),
  }: Pick<GeneratedDeckCheck, "bracket"> & Partial<GeneratedDeckCheck>
): Promise<GeneratedDeckVerdict<RejectionRule>> {
  const deck = withCardNamesOnly(reply);
  const names = new Set(
    [deck.commander, deck.partner ?? "", ...deck.cards.map((card) => card.name)]
      .map((name) => name.trim())
      .filter((name) => name.length > 0)
  );
  const cards = await fetchInBatches([...names].map((name) => ({ name })));
  return checkGeneratedDeckLegalityCoded(deck, buildScryfallNameIndex(cards), {
    today,
    bracket,
  });
}
