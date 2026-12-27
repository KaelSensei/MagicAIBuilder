/**
 * Compares two decks: the cards they share or not, and deck-level signals
 * (curve, price, colours, strategic roles).
 *
 * The curve, the price, the colours and the roles read the deck you play, by
 * the builder's own rules (`partitionApiCards` for the command zone,
 * `playedDeckCards` for the rest), so the comparison and the builder agree on
 * the same deck (I-31, I-37). A deck's price keeps the copies without one
 * apart (`groupPrice`), so an unknown price never reads as $0 (I-08).
 *
 * @module deck/comparison
 */
import { playedDeckCards } from "./played-deck-cards";
import { groupPrice, type GroupPrice } from "./price-breakdown";
import { partitionApiCards } from "./store-factories";
import type { CardCategory, DeckZone } from "./types";
import { splitMoves } from "./zone-moves";

export interface ComparableDeckCard {
  readonly scryfallId?: string;
  readonly name: string;
  readonly quantity: number;
  /** The card's colour identity (CR 903.4), in the symbols W, U, B, R, G; empty for a colourless card. */
  readonly colorIdentity: readonly string[];
  /** Absent reads as the main deck, the column's default. */
  readonly zone?: DeckZone;
}

/**
 * One deck row as a deck API sends it. The zone and the command-zone flags
 * place it in the deck you play; an absent one reads as its column default
 * (`prisma/schema.prisma`: zone "main", not a commander, not a partner). The
 * public allowlist (`PUBLIC_DECK_CARD_SELECT`) sends no zone.
 */
export interface ComparableDeckProfileCard extends ComparableDeckCard {
  readonly cmc: number;
  readonly price: number | null;
  readonly category: CardCategory;
  readonly isCommander?: boolean;
  readonly isPartner?: boolean;
}

export type StrategicCardRole = Extract<
  CardCategory,
  "ramp" | "draw" | "removal" | "boardWipe" | "protection" | "winCondition"
>;

export interface DeckRoleDifference {
  readonly role: StrategicCardRole;
  readonly leftQuantity: number;
  readonly rightQuantity: number;
}

export interface DeckProfileComparison {
  readonly leftAverageCmc: number;
  readonly rightAverageCmc: number;
  readonly leftPrice: GroupPrice;
  readonly rightPrice: GroupPrice;
  readonly onlyLeftColors: readonly string[];
  readonly onlyRightColors: readonly string[];
  readonly roleDifferences: readonly DeckRoleDifference[];
}

export interface DeckComparisonCard {
  readonly key: string;
  readonly name: string;
  readonly colorIdentity: readonly string[];
  readonly quantity: number;
}

export interface SharedDeckComparisonCard {
  readonly key: string;
  readonly name: string;
  readonly colorIdentity: readonly string[];
  readonly leftQuantity: number;
  readonly rightQuantity: number;
}

/** Copies both decks hold, in another zone in the second (I-55 3.8). */
export interface MovedDeckComparisonCard extends DeckComparisonCard {
  readonly from: DeckZone;
  readonly to: DeckZone;
}

export interface DeckCardComparison {
  readonly shared: readonly SharedDeckComparisonCard[];
  readonly onlyLeft: readonly DeckComparisonCard[];
  readonly onlyRight: readonly DeckComparisonCard[];
  readonly quantityChanges: readonly SharedDeckComparisonCard[];
  /** Shared cards of which some copies change zone. */
  readonly moved: readonly MovedDeckComparisonCard[];
}

/** The zones, in the order copies are paired in. */
const ZONES = [
  "main",
  "sideboard",
  "maybeboard",
] as const satisfies readonly DeckZone[];

interface AggregatedCard {
  readonly normalizedName: string;
  readonly scryfallId?: string;
  readonly name: string;
  readonly colorIdentity: readonly string[];
  quantity: number;
  readonly copiesIn: Map<DeckZone, number>;
}

function normalizeCardName(name: string): string {
  return name.trim().replaceAll(/\s+/g, " ").toLocaleLowerCase("en");
}

function aggregateCards(
  cards: readonly ComparableDeckCard[]
): Map<string, AggregatedCard> {
  const result = new Map<string, AggregatedCard>();
  for (const card of cards) {
    const normalizedName = normalizeCardName(card.name);
    const existing = result.get(normalizedName);
    const zone = card.zone ?? "main";
    if (existing) {
      existing.quantity += card.quantity;
      existing.copiesIn.set(
        zone,
        (existing.copiesIn.get(zone) ?? 0) + card.quantity
      );
      continue;
    }
    result.set(normalizedName, {
      normalizedName,
      scryfallId: card.scryfallId,
      name: card.name.trim().replaceAll(/\s+/g, " "),
      colorIdentity: card.colorIdentity,
      quantity: card.quantity,
      copiesIn: new Map([[zone, card.quantity]]),
    });
  }
  return result;
}

function movedCopies(
  left: AggregatedCard,
  right: AggregatedCard
): readonly MovedDeckComparisonCard[] {
  const gained = ZONES.map(
    (zone) =>
      [
        zone,
        (right.copiesIn.get(zone) ?? 0) - (left.copiesIn.get(zone) ?? 0),
      ] as const
  );
  return splitMoves(new Map(gained)).moves.map((move) => ({
    key: `${comparisonKey(left, right)}/${move.from}/${move.to}`,
    name: left.name,
    colorIdentity: left.colorIdentity,
    ...move,
  }));
}

function comparisonKey(left: AggregatedCard, right?: AggregatedCard): string {
  if (left.scryfallId && (!right || left.scryfallId === right.scryfallId)) {
    return left.scryfallId;
  }
  return left.normalizedName;
}

function byName<T extends { readonly name: string }>(
  left: T,
  right: T
): number {
  return left.name.localeCompare(right.name);
}

const COLOR_ORDER = ["W", "U", "B", "R", "G", "C"] as const;
const STRATEGIC_ROLE_ORDER: readonly StrategicCardRole[] = [
  "ramp",
  "draw",
  "removal",
  "boardWipe",
  "protection",
  "winCondition",
];

function isStrategicRole(
  category: CardCategory
): category is StrategicCardRole {
  return (
    category === "ramp" ||
    category === "draw" ||
    category === "removal" ||
    category === "boardWipe" ||
    category === "protection" ||
    category === "winCondition"
  );
}

interface DeckProfileTotals {
  readonly averageCmc: number;
  readonly price: GroupPrice;
  readonly colors: ReadonlySet<string>;
  readonly roles: ReadonlyMap<StrategicCardRole, number>;
}

function roundMetric(value: number): number {
  return Math.round(value * 100) / 100;
}

/** A row with its zone and command-zone flags read, absent ones as their column defaults. */
function withStoredDefaults(card: ComparableDeckProfileCard) {
  return {
    ...card,
    zone: card.zone ?? "main",
    isCommander: card.isCommander ?? false,
    isPartner: card.isPartner ?? false,
  };
}

/**
 * The rows of the deck you play: the commander, the partner and the main
 * deck, as the builder selects them (`useDeckPrice`, the deck statistics).
 *
 * CR 903.5a: a Commander deck counts its commander among its cards. CR 100.4:
 * a sideboard is held outside the deck; Considering is the builder's
 * shortlist, not a game zone. CR 702.139a: a companion starts outside the
 * game, so it is not part of the deck either.
 */
export function playedDeckRows(
  cards: readonly ComparableDeckProfileCard[]
): readonly ComparableDeckProfileCard[] {
  const { commanderCard, partnerCard, deckCards } = partitionApiCards(
    cards.map(withStoredDefaults)
  );
  return playedDeckCards({
    commander: commanderCard,
    partner: partnerCard,
    cards: deckCards,
  });
}

function profileTotals(
  cards: readonly ComparableDeckProfileCard[]
): DeckProfileTotals {
  let quantity = 0;
  let totalCmc = 0;
  const playedRows = playedDeckRows(cards);
  const colors = new Set<string>();
  const roles = new Map<StrategicCardRole, number>();

  for (const card of playedRows) {
    const cardQuantity = Math.max(0, card.quantity);
    quantity += cardQuantity;
    totalCmc += Math.max(0, card.cmc) * cardQuantity;
    for (const color of card.colorIdentity) colors.add(color);
    if (isStrategicRole(card.category)) {
      roles.set(card.category, (roles.get(card.category) ?? 0) + cardQuantity);
    }
  }

  return {
    averageCmc: quantity === 0 ? 0 : roundMetric(totalCmc / quantity),
    price: groupPrice(playedRows),
    colors,
    roles,
  };
}

/**
 * Compare deterministic deck-level signals that explain why two lists play differently.
 *
 * Every signal — the average mana value, the price, the colours and the
 * strategic roles — counts the deck you play only: the commander, the partner
 * and the main deck (CR 903.5a). Sideboard and Considering rows (CR 100.4) and
 * the companion (CR 702.139a) stay out, so two decks that play the same cards
 * show no difference. A row sent without a zone counts as a main-deck row.
 *
 * A row whose `price` is null is never counted as $0: the price says how many
 * copies have none, or that no copy has one.
 *
 * @param left Every row of the first deck, in any zone.
 * @param right Every row of the second deck, in any zone.
 * @returns Weighted curve, price, and color-identity differences.
 */
export function compareDeckProfiles(
  left: readonly ComparableDeckProfileCard[],
  right: readonly ComparableDeckProfileCard[]
): DeckProfileComparison {
  const leftProfile = profileTotals(left);
  const rightProfile = profileTotals(right);

  return {
    leftAverageCmc: leftProfile.averageCmc,
    rightAverageCmc: rightProfile.averageCmc,
    leftPrice: leftProfile.price,
    rightPrice: rightProfile.price,
    onlyLeftColors: COLOR_ORDER.filter(
      (color) =>
        leftProfile.colors.has(color) && !rightProfile.colors.has(color)
    ),
    onlyRightColors: COLOR_ORDER.filter(
      (color) =>
        rightProfile.colors.has(color) && !leftProfile.colors.has(color)
    ),
    roleDifferences: STRATEGIC_ROLE_ORDER.flatMap((role) => {
      const leftQuantity = leftProfile.roles.get(role) ?? 0;
      const rightQuantity = rightProfile.roles.get(role) ?? 0;
      return leftQuantity === rightQuantity
        ? []
        : [{ role, leftQuantity, rightQuantity }];
    }),
  };
}

/**
 * Compare two deck card lists by oracle identity rather than printing identity.
 *
 * @param left Cards in the first deck.
 * @param right Cards in the second deck.
 * @returns Stable groups for shared cards, exclusive cards, quantity changes and moves between
 *   zones. A card moved to the sideboard is still shared; two lists of the deck you play, as the
 *   precon and the playtest changes compare, have one zone and so no move.
 */
export function compareDeckCards(
  left: readonly ComparableDeckCard[],
  right: readonly ComparableDeckCard[]
): DeckCardComparison {
  const leftCards = aggregateCards(left);
  const rightCards = aggregateCards(right);
  const shared: SharedDeckComparisonCard[] = [];
  const onlyLeft: DeckComparisonCard[] = [];
  const onlyRight: DeckComparisonCard[] = [];
  const moved: MovedDeckComparisonCard[] = [];

  for (const [normalizedName, leftCard] of leftCards) {
    const rightCard = rightCards.get(normalizedName);
    if (!rightCard) {
      onlyLeft.push({
        key: comparisonKey(leftCard),
        name: leftCard.name,
        colorIdentity: leftCard.colorIdentity,
        quantity: leftCard.quantity,
      });
      continue;
    }
    moved.push(...movedCopies(leftCard, rightCard));
    shared.push({
      key: comparisonKey(leftCard, rightCard),
      name: leftCard.name,
      colorIdentity: leftCard.colorIdentity,
      leftQuantity: leftCard.quantity,
      rightQuantity: rightCard.quantity,
    });
  }

  for (const [normalizedName, rightCard] of rightCards) {
    if (!leftCards.has(normalizedName)) {
      onlyRight.push({
        key: comparisonKey(rightCard),
        name: rightCard.name,
        colorIdentity: rightCard.colorIdentity,
        quantity: rightCard.quantity,
      });
    }
  }

  shared.sort(byName);
  onlyLeft.sort(byName);
  onlyRight.sort(byName);
  moved.sort(byName);

  return {
    shared,
    onlyLeft,
    onlyRight,
    quantityChanges: shared.filter(
      (card) => card.leftQuantity !== card.rightQuantity
    ),
    moved,
  };
}
