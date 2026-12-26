/**
 * The colour identity restriction of a stored deck: which main-deck cards and
 * which companion fall outside the command zone's colours.
 *
 * Format-rules context (still under `lib/deck`, see architecture.md); read by
 * the deck stats, the deck editor, the companion zone and the AI deck check.
 * Rules: CR 903.5c, every colour of a card's identity must be in the
 * commander's (with two commanders, both identities, CR 702.124c). The rule
 * belongs to the Commander variants (`hasColorIdentity`): a deck switched to a
 * constructed format breaks nothing, even while it still holds a commander. CR 903.5e:
 * a rulebreaker commander's exceptions (`modules/format-rules`, the
 * rulebreaker table) admit some cards whatever their identity. CR 113.6n: those
 * exceptions never change a card's legality or banned status, which this file
 * does not read.
 *
 * @module deck/color-identity
 */
import {
  deckConstructionExceptions,
  isIdentityExempt,
  rulebreakerAdmission,
  type ConstructionCard,
  type RulebreakerAdmission,
  type RulebreakerException,
} from "@/modules/format-rules";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { basicsOfTheChosenType } from "./colourless-basic-lands";
import { getFormatConfig } from "./formats";
import type { Deck } from "./types";

export interface ColorIdentityViolation {
  readonly cardId: string;
  readonly cardName: string;
}

function buildCommanderIdentitySet(deck: Pick<Deck, "commander" | "partner">): ReadonlySet<string> {
  return new Set([...(deck.commander?.colorIdentity ?? []), ...(deck.partner?.colorIdentity ?? [])]);
}

/**
 * The exceptions the deck's commander and partner grant (CR 903.5e). A stored
 * card has no Oracle id, so the table finds it by its exact Oracle name.
 *
 * @param deck - The deck whose command zone is read; the companion and the 99 grant nothing
 * @returns The rulebreaker exceptions, empty for any other commander
 */
export function commandZoneExceptions(
  deck: Pick<Deck, "commander" | "partner">
): readonly RulebreakerException[] {
  return commanderNameExceptions(commandZoneNames(deck));
}

/** The commander's and the partner's names: never the companion or the 99. */
function commandZoneNames(deck: Pick<Deck, "commander" | "partner">): readonly string[] {
  return [deck.commander, deck.partner].flatMap((card) => (card ? [card.name] : []));
}

/**
 * The exceptions of command-zone cards known only by name (CR 903.5e): a
 * stored card, or a name a request sent, has no Oracle id, so the table
 * matches the exact Oracle name.
 *
 * @param names - The commander's and the partner's names; never a card of the 99
 * @returns The rulebreaker exceptions, empty when no name is a rulebreaker's
 */
export function commanderNameExceptions(
  names: readonly string[]
): readonly RulebreakerException[] {
  return deckConstructionExceptions(names.map((name) => ({ oracleId: null, name })));
}

/** What the identity rule reads of a card: a deck row, a package card or a Scryfall card. */
export interface IdentityCard {
  readonly colorIdentity: readonly string[];
  readonly typeLine: string;
  readonly cmc: number;
  /**
   * Oracle text, `""` when none: changeling makes it every creature type (CR 702.73a). A card in
   * two parts has both, joined; on 2026-12-20 no card had changeling on its second part alone.
   */
  readonly oracleText: string;
}

/**
 * What the identity rule reads of a Scryfall card: the AI copilot's readers
 * ask {@link isOutsideDeckIdentity} with it.
 *
 * @param card - Scryfall card data
 * @returns Its identity letters, type line, mana value and top-level Oracle
 *   text, `""` when Scryfall sends none there (a card with faces)
 */
export function scryfallIdentityCard(card: ScryfallCard): IdentityCard {
  return {
    colorIdentity: card.color_identity,
    typeLine: card.type_line,
    cmc: card.cmc,
    oracleText: card.oracle_text ?? "",
  };
}

/** The colours a deck's command zone allows and its rulebreaker exceptions. */
export interface DeckIdentityRule {
  readonly colors: ReadonlySet<string>;
  readonly exceptions: readonly RulebreakerException[];
}

/**
 * Whether the card's identity leaves the command zone's (CR 903.5c) and no
 * rulebreaker exception admits it (CR 903.5e). Every identity reader asks
 * this one question; legality is not read (CR 113.6n).
 *
 * @param rule - The command zone's colours and exceptions
 * @param card - The card's identity letters, type line and mana value
 * @returns True when the card is outside the deck's colour identity
 */
export function isOutsideDeckIdentity(
  rule: DeckIdentityRule,
  card: IdentityCard
): boolean {
  return (
    isCardOutsideColorIdentity(rule.colors, card) &&
    !isIdentityExempt(constructionCardOf(card), rule.exceptions)
  );
}

/** What a rulebreaker exception tests of a card: its front face (CR 903.5e, 712.6a). */
function constructionCardOf(card: IdentityCard): ConstructionCard {
  return { typeLine: card.typeLine, manaValue: card.cmc, oracleText: card.oracleText };
}

/** Whether the deck has a commander whose colours bind it (CR 903.5c), which its format decides. */
function hasIdentityRule(deck: Pick<Deck, "commander" | "format">): boolean {
  return deck.commander !== null && getFormatConfig(deck.format).hasColorIdentity;
}

/** The identity rule of a stored deck's commander and partner. */
function deckIdentityRule(deck: Deck): DeckIdentityRule {
  return { colors: buildCommanderIdentitySet(deck), exceptions: commandZoneExceptions(deck) };
}

/**
 * The main-deck cards outside the command zone's colour identity (CR 903.5c),
 * less those a rulebreaker commander admits (CR 903.5e) and, in Brawl, the
 * basic lands a colourless commander admits (CR 903.12e), by name then id.
 *
 * @param deck - The deck; only its main zone is checked
 * @returns The violations, empty when the deck has no commander or its format no such rule
 */
export function getColorIdentityViolations(deck: Deck): readonly ColorIdentityViolation[] {
  if (!hasIdentityRule(deck)) return [];
  const rule = deckIdentityRule(deck);
  const mainCards = deck.cards.filter((c) => c.zone === "main");

  const isAdmittedBasic =
    deck.format === "brawl" && rule.colors.size === 0
      ? basicsOfTheChosenType(mainCards)
      : () => false;

  const violations: ColorIdentityViolation[] = [];
  for (const c of mainCards) {
    if (!isOutsideDeckIdentity(rule, c) || isAdmittedBasic(c)) continue;
    violations.push({ cardId: c.id, cardName: c.name });
  }
  return violations.sort((a, b) => {
    if (a.cardName !== b.cardName) return a.cardName < b.cardName ? -1 : 1;
    if (a.cardId !== b.cardId) return a.cardId < b.cardId ? -1 : 1;
    return 0;
  });
}

/**
 * The rulebreaker commander that admits a card whose identity leaves the
 * command zone's (CR 903.5c), and through which exception (CR 903.5e): why
 * an off-colour card is no violation. A card the colours already allow needs
 * no admission; a rulebreaker in the 99 grants nothing.
 *
 * @param deck - The deck whose commander and partner are read
 * @param card - The card's identity letters, type line and mana value
 * @returns The admission, or undefined when the card needs none or none applies
 */
export function admittedByRulebreaker(
  deck: Pick<Deck, "commander" | "partner">,
  card: IdentityCard
): RulebreakerAdmission | undefined {
  if (!deck.commander) return undefined;
  if (!isCardOutsideColorIdentity(buildCommanderIdentitySet(deck), card)) return undefined;
  // A stored card has no Oracle id: the table finds it by its exact name.
  const commandZone = commandZoneNames(deck).map((name) => ({ oracleId: null, name }));
  return rulebreakerAdmission(commandZone, constructionCardOf(card));
}

/**
 * Every main-deck card a rulebreaker commander admits, by row id: the cards
 * {@link getColorIdentityViolations} leaves out only because of an exception.
 *
 * @param deck - The deck; only its main zone is read
 * @returns The admissions, empty when the commander is no rulebreaker or the format has no
 *   identity rule to except a card from
 */
export function rulebreakerAdmissions(deck: Deck): ReadonlyMap<string, RulebreakerAdmission> {
  const admissions = new Map<string, RulebreakerAdmission>();
  if (!hasIdentityRule(deck)) return admissions;
  for (const card of deck.cards) {
    const admission = card.zone === "main" ? admittedByRulebreaker(deck, card) : undefined;
    if (admission) admissions.set(card.id, admission);
  }
  return admissions;
}

/**
 * Whether a colour of the card's identity is missing from `commanderIdentity`
 * (CR 903.5c), before any rulebreaker exception.
 *
 * @param commanderIdentity - The command zone's colours
 * @param card - The card's identity letters
 * @returns True when the card's identity leaves the commander's
 */
export function isCardOutsideColorIdentity(
  commanderIdentity: ReadonlySet<string>,
  card: Pick<IdentityCard, "colorIdentity">
): boolean {
  return card.colorIdentity.some((color) => !commanderIdentity.has(color));
}

/**
 * Whether the companion's identity leaves the command zone's (CR 903.5c), and
 * no rulebreaker exception of the commander admits it (CR 903.5e).
 *
 * @param deck - The deck; false when it has no commander, no companion, or a format without
 *   the identity rule
 * @returns True when the companion is outside the deck's colour identity
 */
export function isCompanionOutsideColorIdentity(deck: Deck): boolean {
  if (!deck.companion || !hasIdentityRule(deck)) return false;
  return isOutsideDeckIdentity(deckIdentityRule(deck), deck.companion);
}
