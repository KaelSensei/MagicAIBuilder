import {
  forkedPrintingSource,
  type PrintingSource,
} from "@/lib/printing/printing-source";
import { commandSlotIdsOf } from "./bulk-edit-command-zone";
import type { RuledCopy } from "./ruled-copy";
import type { DeckZone } from "./types";

/** Minimal public deck shape needed to create an attributed fork. */
export interface ForkSourceDeck {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly format: string;
  readonly targetBracket: number;
  readonly commanderId: string | null;
  readonly commanderName: string | null;
  readonly partnerId: string | null;
  readonly companionId: string | null;
  readonly pairingType: string;
  readonly userId: string | null;
  readonly userName: string | null;
  readonly isPublic?: boolean;
  readonly shareEnabled?: boolean;
  readonly cards: readonly ForkSourceCard[];
}

interface ForkSourceCard {
  readonly scryfallId: string;
  readonly name: string;
  readonly manaCost: string;
  readonly cmc: number;
  readonly typeLine: string;
  readonly oracleText: string;
  readonly power: string | null;
  readonly toughness: string | null;
  readonly colorIdentity: readonly string[];
  readonly isGameChanger: boolean;
  readonly isBanned: boolean;
  readonly price: number | null;
  readonly priceEur: number | null;
  readonly imageUri: string;
  readonly artCropUri: string;
  readonly category: string;
  readonly quantity: number;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly zone: DeckZone;
  readonly printingSource: string;
}

interface ForkCardData {
  readonly scryfallId: string;
  readonly name: string;
  readonly manaCost: string;
  readonly cmc: number;
  readonly typeLine: string;
  readonly oracleText: string;
  readonly power: string | null;
  readonly toughness: string | null;
  readonly colorIdentity: string[];
  readonly isGameChanger: boolean;
  readonly isBanned: boolean;
  readonly price: number | null;
  readonly priceEur: number | null;
  readonly imageUri: string;
  readonly artCropUri: string;
  readonly category: string;
  readonly quantity: number;
  readonly isCommander: boolean;
  readonly isPartner: boolean;
  readonly zone: DeckZone;
  readonly printingSource: PrintingSource;
}

export interface ForkData {
  readonly name: string;
  readonly description: string | null;
  readonly format: string;
  readonly targetBracket: number;
  readonly commanderId: string | null;
  readonly commanderName: string | null;
  readonly partnerId: string | null;
  readonly companionId: string | null;
  readonly pairingType: string;
  readonly userId: string;
  readonly shareToken: null;
  readonly shareEnabled: false;
  readonly isPublic: false;
  readonly forkedFromDeckId: string;
  readonly forkedFromDeckName: string;
  readonly forkedFromUserName: string | null;
  readonly cards: readonly ForkCardData[];
}

/**
 * Build a private, attributed copy of a public deck.
 *
 * The copy carries the deck list, its commander and its zones. The source
 * owner's budget, bracket override and card notes are not part of
 * {@link ForkSourceDeck}, so they cannot reach the copy.
 *
 * @param source - public deck and its complete card list
 * @param userId - account that will own the new deck
 * @returns Prisma-compatible deck creation data
 */
export function buildForkData(source: ForkSourceDeck, userId: string): ForkData {
  return {
    name: `${source.name} (Fork)`,
    description: source.description,
    format: source.format,
    targetBracket: source.targetBracket,
    commanderId: source.commanderId,
    commanderName: source.commanderName,
    partnerId: source.partnerId,
    companionId: source.companionId,
    pairingType: source.pairingType,
    userId,
    shareToken: null,
    shareEnabled: false,
    isPublic: false,
    forkedFromDeckId: source.id,
    forkedFromDeckName: source.name,
    forkedFromUserName: source.userName,
    cards: source.cards.map((card) => ({
      scryfallId: card.scryfallId,
      name: card.name,
      manaCost: card.manaCost,
      cmc: card.cmc,
      typeLine: card.typeLine,
      oracleText: card.oracleText,
      power: card.power,
      toughness: card.toughness,
      colorIdentity: [...card.colorIdentity],
      isGameChanger: card.isGameChanger,
      isBanned: card.isBanned,
      price: card.price,
      priceEur: card.priceEur,
      imageUri: card.imageUri,
      artCropUri: card.artCropUri,
      category: card.category,
      quantity: card.quantity,
      isCommander: card.isCommander,
      isPartner: card.isPartner,
      zone: card.zone,
      printingSource: forkedPrintingSource(card.printingSource),
    })),
  };
}

/**
 * The same copy, in the printings the forker's own rule chose (I-57 requirement 3.3). The deck's
 * record of its command zone follows the rows that changed.
 *
 * @param fork - the copy, in the source's printings
 * @param ruled - what the rule gave to its cards, by index
 */
export function forkInPrintings(
  fork: ForkData,
  { columns }: Pick<RuledCopy, "columns">
): ForkData {
  const cards = fork.cards.map((card, index) => ({
    ...card,
    ...columns.get(index),
  }));
  return {
    ...fork,
    ...commandSlotIdsOf(cards.filter((_, index) => columns.has(index))),
    cards,
  };
}
