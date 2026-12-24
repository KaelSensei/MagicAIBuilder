/**
 * Ikoria's companions: which cards are one, the deck-building rule each sets and what a deck
 * breaks, all as values.
 *
 * Each rule is the card's Oracle text, read on 2026-12-23 at
 * https://api.scryfall.com/cards/named?exact=<name>. All of them speak of the "starting deck": the
 * deck without its sideboard, before the commander is set aside (CR 702.139b). The companion itself
 * is outside the game (CR 702.139a), so no rule reads it.
 *
 * Deck building, pure. Not responsible for: the words, which the companion's row and the bracket
 * panel give in the player's language (`components/deck/companion-rule-text.ts` and
 * `deck-warning-text.ts`).
 *
 * @module deck/companion
 */
import type { Deck, DeckCard } from "./types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type {
  BrokenCardRule,
  CompanionRefusal,
  CompanionWarning,
} from "./deck-warning";
import type { DeckFormat } from "./formats";
import {
  cardTypesOf,
  isNonlandCard,
  isOutsideKaheeraTypes,
  repeatsManaSymbol,
} from "./companion-card";
import { countDeckCards, deckSizeRuleInFormat } from "./deck-size";
import { getFormatConfig } from "./formats";
import { PIP_COLORS } from "./mana-alignment";
import { isPermanentCard } from "./permanent-card";
import { sortedUniqueNames } from "./sorted-unique-names";

/** The one companion refused by name: its rule asks nothing of a singleton deck (CR 903.5b). */
export const LUTRI_SPELLCHASER_NAME = "Lutri, the Spellchaser";

/** What a format makes of companions: it takes them all, all but Lutri, or none. */
type CompanionPolicy = "all" | "allButLutri" | "none";

/**
 * Each format's policy. No CR rule refuses Lutri as a companion; each format says so itself:
 *
 * - Commander: "only banned as a companion"; the deck may run the card
 *   (https://magic.wizards.com/en/banned-restricted-list, read 2026-12-23).
 * - Brawl: the same page bans the card outright.
 * - Duel Commander: "Banned as Companion" holds Lutri alone in the list of 2026-11-30
 *   (https://www.duelcommander.org/banlist/, read 2026-12-24). Scryfall has no value for it and
 *   answers `duel: legal`, so a change of that list has to be made here by hand.
 *
 * Oathbreaker takes none, by its own rules: "Abilities that refer to cards owned 'outside the game'
 * do not function in Oathbreaker" (906.13, https://oathbreakermtg.org/rules/), and a companion is
 * such a card (CR 702.139a). Its FAQ says so by name, and that the card may still be played in the
 * deck, "where the deck building restrictions don't apply" (https://oathbreakermtg.org/faq/, both
 * read 2026-12-23).
 */
const COMPANION_POLICY: Readonly<Record<DeckFormat, CompanionPolicy>> = {
  commander: "allButLutri",
  duel: "allButLutri",
  brawl: "allButLutri",
  oathbreaker: "none",
  standard: "all",
  pioneer: "all",
  modern: "all",
  legacy: "all",
  vintage: "all",
  pauper: "all",
};

/**
 * A companion whose rule the player checks by hand: Zirda, whose activated abilities (CR 602.1) the
 * stored text does not tell for certain, and `oracleText` for a card that is none of the ten.
 */
export type ManualCompanionRule = "zirda" | "oracleText";

/**
 * A companion's deck-building rule. No card sets `none`, `mono_color` or `nonland_maximum` today.
 */
export type CompanionCondition =
  | { type: "none" }
  /** Permanent cards of this mana value or less; instants and sorceries are free (Lurrus). */
  | { type: "max_cmc"; value: number }
  /** Nonland cards of this mana value or more (Keruga). */
  | { type: "min_cmc"; value: number }
  /** Even mana values only; 0 is even, so lands pass (Gyruda). */
  | { type: "even_cmc" }
  /** Odd mana values only, lands aside (Obosh). */
  | { type: "odd_cmc" }
  /** Nonland cards with different names (Lutri). */
  | { type: "singleton" }
  /** No mana symbol twice in one mana cost (Jegantha). */
  | { type: "distinct_mana_symbols" }
  /** Creature cards that are Cats, Elementals, Nightmares, Dinosaurs or Beasts (Kaheera). */
  | { type: "creature_types" }
  /** One card type that every nonland card has (Umori). */
  | { type: "shared_card_type" }
  /** This many cards more than the minimum deck size (Yorion). */
  | { type: "larger_deck"; extra: number }
  | { type: "mono_color"; color: string }
  | { type: "nonland_maximum"; value: number }
  | { type: "custom"; rule: ManualCompanionRule };

/** What a companion rule reads of a card: a deck row, or a card judged before it joins the deck. */
export type CompanionCheckCard = Pick<
  DeckCard,
  | "name"
  | "manaCost"
  | "cmc"
  | "typeLine"
  | "oracleText"
  | "colorIdentity"
  | "zone"
>;

/**
 * The deck's rows a companion's rule reads. CR 702.139b: the starting deck is the deck "after you've
 * set aside any sideboard cards"; Considering is the builder's shortlist, not a part of the deck.
 *
 * @param cards - the deck's rows; the commander and the partner, which count too, are apart
 * @returns the main deck's rows
 */
export function deckCardsForCompanionCheck<Card extends Pick<DeckCard, "zone">>(
  cards: readonly Card[]
): readonly Card[] {
  return cards.filter((card) => card.zone === "main");
}

/** The ten companions of Ikoria, by the name on the card, with the rule each sets. */
const CONDITION_BY_NAME: ReadonlyMap<string, CompanionCondition> = new Map<
  string,
  CompanionCondition
>([
  ["Gyruda, Doom of Depths", { type: "even_cmc" }],
  ["Jegantha, the Wellspring", { type: "distinct_mana_symbols" }],
  ["Kaheera, the Orphanguard", { type: "creature_types" }],
  ["Keruga, the Macrosage", { type: "min_cmc", value: 3 }],
  ["Lurrus of the Dream-Den", { type: "max_cmc", value: 2 }],
  [LUTRI_SPELLCHASER_NAME, { type: "singleton" }],
  ["Obosh, the Preypiercer", { type: "odd_cmc" }],
  ["Umori, the Collector", { type: "shared_card_type" }],
  ["Yorion, Sky Nomad", { type: "larger_deck", extra: 20 }],
  ["Zirda, the Dawnwaker", { type: "custom", rule: "zirda" }],
]);

/**
 * @param card - Scryfall card (oracle + keywords)
 * @returns Rule object, or null if the card does not appear to be a Companion
 */
export function detectCompanionCondition(
  card: ScryfallCard
): CompanionCondition | null {
  if (!isScryfallCompanionCard(card)) return null;
  const named = CONDITION_BY_NAME.get(card.name);
  if (named) return named;
  return { type: "custom", rule: "oracleText" };
}

/**
 * @param card - Deck card (name + oracle)
 * @returns Same as {@link detectCompanionCondition} using stored fields
 */
export function detectCompanionConditionFromDeckCard(
  card: Pick<DeckCard, "name" | "oracleText">
): CompanionCondition | null {
  const named = CONDITION_BY_NAME.get(card.name);
  if (named) return named;
  if (!oracleIncludesCompanionKeyword(card.oracleText ?? "")) return null;
  return { type: "custom", rule: "oracleText" };
}

function oracleIncludesCompanionKeyword(oracle: string): boolean {
  return /\bCompanion\b/.test(oracle);
}

/**
 * True if Scryfall marks the card with the Companion keyword or Oracle contains Companion.
 */
export function isScryfallCompanionCard(card: ScryfallCard): boolean {
  const kw = card.keywords ?? [];
  if (kw.some((k) => k.toLowerCase() === "companion")) return true;
  return oracleIncludesCompanionKeyword(card.oracle_text ?? "");
}

/**
 * Whether a companion can do anything in a format, whichever card it is.
 *
 * @param format - the deck's format
 * @returns false for Oathbreaker only
 */
export function companionsWorkIn(format: DeckFormat): boolean {
  return COMPANION_POLICY[format] !== "none";
}

/**
 * Why a format refuses a card as a companion, whatever the deck holds. Every way in asks it: the
 * search's Companion pick, both imports, Bulk Edit and the preview of a format switch.
 *
 * @param format - the deck's format, or the one it would switch to
 * @param card - a card with Companion
 * @returns the reason, worded like any warning of the deck, or null when the format takes the card
 */
export function companionRefusalIn(
  format: DeckFormat,
  card: Pick<ScryfallCard, "name">
): CompanionRefusal | null {
  if (!companionsWorkIn(format))
    return { kind: "companionNotInFormat", format };
  return card.name === LUTRI_SPELLCHASER_NAME &&
    COMPANION_POLICY[format] === "allButLutri"
    ? { kind: "companionBanned", format }
    : null;
}

/** How many offending names a companion warning gives before it says there are more. */
const NAMED_OFFENDERS = 3;

/** Whether a deck meets a companion's rule and, when it does not, what breaks it. */
export type CompanionCheck =
  | { readonly valid: true; readonly reason?: undefined }
  | { readonly valid: false; readonly reason: CompanionWarning };

/** The answer for a rule the deck meets or not, with what to say when it does not. */
function checkOf(isMet: boolean, reason: CompanionWarning): CompanionCheck {
  return isMet ? { valid: true } : { valid: false, reason };
}

/** The answer for a rule each card keeps or breaks by itself. */
function checkEachCard(
  offending: readonly CompanionCheckCard[],
  rule: BrokenCardRule
): CompanionCheck {
  // Unique, alphabetical names keep the sample independent of deck row order.
  const names = sortedUniqueNames(offending.map((card) => card.name));
  return checkOf(names.length === 0, {
    ...rule,
    names: names.slice(0, NAMED_OFFENDERS),
    hasMore: names.length > NAMED_OFFENDERS,
  });
}

/** A rule about mana values (CR 202.3). Lands are exempt, by the card's words or at 0 (CR 202.3a). */
type ManaValueRule = Extract<
  CompanionCondition,
  { type: "max_cmc" | "min_cmc" | "even_cmc" | "odd_cmc" }
>;

/** Checks the mana values; {X} counts as 0 in the deck (CR 202.3e), as in Scryfall's figure. */
function checkManaValues(
  rule: ManaValueRule,
  cards: readonly CompanionCheckCard[]
): CompanionCheck {
  const nonlandCards = cards.filter(isNonlandCard);
  switch (rule.type) {
    case "max_cmc":
      return checkEachCard(
        cards.filter((c) => isPermanentCard(c) && c.cmc > rule.value),
        { kind: "companionManaValue", max: rule.value }
      );

    case "min_cmc":
      return checkEachCard(
        nonlandCards.filter((c) => c.cmc < rule.value),
        { kind: "companionLowManaValue", min: rule.value }
      );

    case "even_cmc":
      return checkEachCard(
        nonlandCards.filter((c) => c.cmc % 2 !== 0),
        { kind: "companionOddManaValue" }
      );

    case "odd_cmc":
      return checkEachCard(
        nonlandCards.filter((c) => c.cmc % 2 !== 1),
        { kind: "companionEvenManaValue" }
      );

    default: {
      const _exhaustive: never = rule;
      return _exhaustive;
    }
  }
}

/**
 * Umori: "there must be one card type that each nonland card in your starting deck has" (ruling of
 * 2020-04-17). No card is named: which ones are too many depends on the type the player picks.
 */
function checkSharedCardType(
  nonlandCards: readonly CompanionCheckCard[]
): CompanionCheck {
  const [first, ...others] = nonlandCards.map(cardTypesOf);
  const isShared =
    first === undefined ||
    first.some((type) => others.every((types) => types.includes(type)));
  return checkOf(isShared, { kind: "companionNoSharedType" });
}

/**
 * Checks the cards of the starting deck against a companion's rule (CR 702.139b).
 *
 * @param companion - the companion's rule
 * @param deckCards - the deck's rows; only the main deck is read
 * @param commander - the commander, which is a card of the starting deck
 * @param partner - the second commander, likewise
 * @returns valid, or what breaks the rule. Valid too for a rule no single card breaks
 *   (`larger_deck`, see {@link getCompanionDeckWarnings}), a rule the player checks (`custom`), and
 *   `singleton`: the formats with a command zone refuse Lutri, so its rule never decides there.
 */
export function validateCompanionCondition(
  companion: CompanionCondition,
  deckCards: readonly CompanionCheckCard[],
  commander: CompanionCheckCard | null,
  partner: CompanionCheckCard | null
): CompanionCheck {
  const cards = [
    commander,
    partner,
    ...deckCardsForCompanionCheck(deckCards),
  ].filter((card) => card !== null);
  const nonlandCards = cards.filter(isNonlandCard);

  switch (companion.type) {
    case "none":
    case "singleton":
    case "larger_deck":
    case "custom":
      return { valid: true };

    case "max_cmc":
    case "min_cmc":
    case "even_cmc":
    case "odd_cmc":
      return checkManaValues(companion, cards);

    case "distinct_mana_symbols":
      return checkEachCard(cards.filter(repeatsManaSymbol), {
        kind: "companionRepeatedSymbol",
      });

    case "creature_types":
      return checkEachCard(cards.filter(isOutsideKaheeraTypes), {
        kind: "companionCreatureType",
      });

    case "shared_card_type":
      return checkSharedCardType(nonlandCards);

    case "mono_color": {
      const violators = cards.filter((c) => c.colorIdentity.length > 1);
      return checkOf(violators.length === 0, {
        kind: "companionMulticolor",
        count: violators.length,
      });
    }

    case "nonland_maximum":
      return checkOf(nonlandCards.length <= companion.value, {
        kind: "companionNonlandLimit",
        max: companion.value,
        count: nonlandCards.length,
      });

    default: {
      const _exhaustive: never = companion;
      return _exhaustive;
    }
  }
}

/**
 * Yorion: "at least twenty cards more than the minimum deck size". A Commander deck holds exactly
 * 100 cards (CR 903.5a), so "Yorion can never be your chosen companion in a Commander game" (ruling
 * of 2020-04-17), unless the commander lifts the maximum, as Whtz does (CR 903.5e).
 */
function checkLargerDeck(deck: Deck, extra: number): CompanionCheck {
  const { minimum, maximum } = deckSizeRuleInFormat(deck);
  if (maximum !== null) {
    return checkOf(false, {
      kind: "companionFixedDeckSize",
      extra,
      deckSize: maximum,
    });
  }
  const needed = minimum + extra;
  const count = countDeckCards(deck);
  return checkOf(count >= needed, {
    kind: "companionTooFewCards",
    needed,
    count,
  });
}

/**
 * What is wrong with the deck's companion, for the companion's row and the bracket panel.
 * None of it stops the player.
 *
 * @param deck - the deck on screen
 * @returns the warnings, none for a deck without a companion
 */
export function getCompanionDeckWarnings(
  deck: Deck
): readonly CompanionWarning[] {
  const out: CompanionWarning[] = [];
  const comp = deck.companion;
  if (!comp) return out;

  const refusal = companionRefusalIn(deck.format, comp);
  // Where no companion works, its colours and its rule ask nothing of the deck.
  if (refusal?.kind === "companionNotInFormat") return [refusal];
  if (refusal) out.push(refusal);

  // CR 903.5c: the commander's colours bind the Commander variants only.
  if (deck.commander && getFormatConfig(deck.format).hasColorIdentity) {
    const allowed = new Set([
      ...deck.commander.colorIdentity,
      ...(deck.partner?.colorIdentity ?? []),
    ]);
    // Canonical WUBRG order, deduplicated, so the warning does not depend on card data order.
    const bad = PIP_COLORS.filter(
      (c) => comp.colorIdentity.includes(c) && !allowed.has(c)
    );
    if (bad.length > 0) {
      out.push({ kind: "companionColors", colors: bad });
    }
  }

  const condition = detectCompanionConditionFromDeckCard(comp);
  if (condition) {
    const result =
      condition.type === "larger_deck"
        ? checkLargerDeck(deck, condition.extra)
        : validateCompanionCondition(
            condition,
            deck.cards,
            deck.commander,
            deck.partner
          );
    if (!result.valid) {
      out.push(result.reason);
    }
  }

  return out;
}
