/**
 * Ikoria's companions: which cards are one, the deck-building rule each sets and what a deck
 * breaks, all as values.
 *
 * Deck building, pure. Not responsible for: the words, which the companion's row and the bracket
 * panel give in the player's language (`components/deck/companion-rule-text.ts` and
 * `deck-warning-text.ts`).
 *
 * @module deck/companion
 */
import type { Deck, DeckCard } from "./types";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { CompanionWarning } from "./deck-warning";
import { PIP_COLORS } from "./mana-alignment";
import { isPermanentCard } from "./permanent-card";
import { sortedUniqueNames } from "./sorted-unique-names";

/** Banned specifically as companion in Commander (deck may still run the card). */
export const LUTRI_SPELLCHASER_NAME = "Lutri, the Spellchaser";

/**
 * A companion whose rule the player checks by hand: the companions the row states a rule for, and
 * `oracleText` for any other card, whose own text holds it.
 */
export type ManualCompanionRule =
  | "jegantha"
  | "kaheera"
  | "obosh"
  | "umori"
  | "yorion"
  | "zirda"
  | "oracleText";

/**
 * Companion deck-building rule shape. Several companions use `custom` because
 * full validation would require deeper rules parsing. `max_cmc` reads permanent cards only: "Each
 * permanent card in your starting deck has mana value 2 or less", Lurrus of the Dream-Den
 * (https://api.scryfall.com/cards/named?exact=Lurrus+of+the+Dream-Den, read 2026-12-20).
 */
export type CompanionCondition =
  | { type: "none" }
  | { type: "max_cmc"; value: number }
  | { type: "singleton" }
  | { type: "mono_color"; color: string }
  | { type: "even_cmc" }
  | { type: "nonland_maximum"; value: number }
  | { type: "custom"; rule: ManualCompanionRule };

/** What a companion rule reads of a card: a deck row, or a card judged before it joins the deck. */
export type CompanionCheckCard = Pick<
  DeckCard,
  "name" | "cmc" | "typeLine" | "quantity" | "colorIdentity" | "zone"
>;

/** Cards that count toward Companion restrictions (main + sideboard; not commander/partner/companion row). */
export function deckCardsForCompanionCheck<Card extends Pick<DeckCard, "zone">>(
  cards: readonly Card[]
): readonly Card[] {
  return cards.filter((c) => c.zone !== "maybeboard");
}

/** Ikoria companions we encode with explicit or custom rules */
function companionConditionByName(name: string): CompanionCondition | null {
  if (name === "Gyruda, Doom of Depths") return { type: "even_cmc" };
  if (name === "Jegantha, the Wellspring") {
    return { type: "custom", rule: "jegantha" };
  }
  if (name === "Kaheera, the Orphanage") {
    return { type: "custom", rule: "kaheera" };
  }
  if (name === "Lurrus of the Dream-Den") return { type: "max_cmc", value: 2 };
  if (name === "Obosh, the Preypiercer") {
    return { type: "custom", rule: "obosh" };
  }
  if (name === "Umori, the Collector") {
    return { type: "custom", rule: "umori" };
  }
  if (name === "Yorion, Sky Nomad") {
    return { type: "custom", rule: "yorion" };
  }
  if (name === "Zirda, the Dawnwaker") {
    return { type: "custom", rule: "zirda" };
  }
  return null;
}

/**
 * @param card - Scryfall card (oracle + keywords)
 * @returns Rule object, or null if the card does not appear to be a Companion
 */
export function detectCompanionCondition(card: ScryfallCard): CompanionCondition | null {
  if (!isScryfallCompanionCard(card)) return null;
  const named = companionConditionByName(card.name);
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
  const named = companionConditionByName(card.name);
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

export function isBannedCompanionInCommander(card: Pick<ScryfallCard, "name">): boolean {
  return card.name === LUTRI_SPELLCHASER_NAME;
}

function isLandTypeLine(typeLine: string): boolean {
  return typeLine.toLowerCase().includes("land");
}

/** How many offending names a companion warning gives before it says there are more. */
const NAMED_OFFENDERS = 3;

/** Whether a deck meets a companion's rule and, when it does not, what breaks it. */
export type CompanionCheck =
  | { readonly valid: true; readonly reason?: undefined }
  | { readonly valid: false; readonly reason: CompanionWarning };

/**
 * Validates deck + commander + partner against a known Companion rule.
 * Unknown / custom rules return valid (manual check).
 */
export function validateCompanionCondition(
  companion: CompanionCondition,
  deckCards: readonly CompanionCheckCard[],
  commander: CompanionCheckCard | null,
  partner: CompanionCheckCard | null
): CompanionCheck {
  const pool = deckCardsForCompanionCheck(deckCards);
  const allCards = [...(commander ? [commander] : []), ...(partner ? [partner] : []), ...pool];

  switch (companion.type) {
    case "none":
      return { valid: true };

    case "max_cmc": {
      const violators = allCards.filter(
        (c) => isPermanentCard(c) && c.cmc > companion.value
      );
      if (violators.length > 0) {
        // Unique, alphabetical names keep the sample independent of deck row order.
        const names = sortedUniqueNames(violators.map((c) => c.name));
        return {
          valid: false,
          reason: {
            kind: "companionManaValue",
            max: companion.value,
            names: names.slice(0, NAMED_OFFENDERS),
            hasMore: names.length > NAMED_OFFENDERS,
          },
        };
      }
      return { valid: true };
    }

    case "even_cmc": {
      const violators = allCards.filter(
        (c) => !isLandTypeLine(c.typeLine) && c.cmc > 0 && c.cmc % 2 !== 0
      );
      if (violators.length > 0) {
        const violatingCopies = violators.reduce((total, card) => total + card.quantity, 0);
        return {
          valid: false,
          reason: { kind: "companionOddManaValue", count: violatingCopies },
        };
      }
      return { valid: true };
    }

    case "singleton":
      return { valid: true };

    case "mono_color": {
      const violators = allCards.filter((c) => c.colorIdentity.length > 1);
      if (violators.length > 0) {
        return {
          valid: false,
          reason: { kind: "companionMulticolor", count: violators.length },
        };
      }
      return { valid: true };
    }

    case "nonland_maximum": {
      const nonlands = allCards.filter((c) => !isLandTypeLine(c.typeLine));
      if (nonlands.length > companion.value) {
        return {
          valid: false,
          reason: {
            kind: "companionNonlandLimit",
            max: companion.value,
            count: nonlands.length,
          },
        };
      }
      return { valid: true };
    }

    case "custom":
      return { valid: true };

    default: {
      const _exhaustive: never = companion;
      return _exhaustive;
    }
  }
}

/**
 * What is wrong with the deck's companion, for the companion's row and the bracket panel.
 * None of it stops the player.
 *
 * @param deck - the deck on screen
 * @returns the warnings, none for a deck without a companion
 */
export function getCompanionDeckWarnings(deck: Deck): readonly CompanionWarning[] {
  const out: CompanionWarning[] = [];
  const comp = deck.companion;
  if (!comp) return out;

  if (comp.name === LUTRI_SPELLCHASER_NAME) {
    out.push({ kind: "companionBanned" });
  }

  if (deck.commander) {
    const allowed = new Set([
      ...deck.commander.colorIdentity,
      ...(deck.partner?.colorIdentity ?? []),
    ]);
    // Canonical WUBRG order, deduplicated, so the warning does not depend on card data order.
    const bad = PIP_COLORS.filter((c) => comp.colorIdentity.includes(c) && !allowed.has(c));
    if (bad.length > 0) {
      out.push({ kind: "companionColors", colors: bad });
    }
  }

  const condition = detectCompanionConditionFromDeckCard(comp);
  if (condition) {
    const result = validateCompanionCondition(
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
