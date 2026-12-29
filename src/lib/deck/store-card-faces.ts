/**
 * Face mapping between Scryfall cards, stored double-faced text, and deck cards.
 *
 * A Scryfall card's faces come from the catalog's one mapper, `buildCardFaces`
 * (`lib/scryfall/faces.ts`); this module derives the rest of the deck card from
 * them, and rebuilds the faces of a stored row from its `Front // Back` fields.
 */
import type { DeckCard, CardFace, PrintingColumns } from "./types";
import { categorizeDfcCard } from "./categories";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { buildCardFaces } from "@/lib/scryfall/faces";
import { getCardImageUri, buildScryfallImageUrl } from "@/lib/scryfall/images";
import { priceEurOf, priceUsdOf } from "@/lib/scryfall/price";
import type { PrintingSource } from "@/lib/printing/printing-source";

export type { PrintingColumns };

/**
 * Keeps a printed power or toughness, treating an empty string as absent.
 *
 * @param faceValue - value printed on the front face
 * @param cardValue - value printed on the card itself
 * @returns the stat, or null when neither side has one
 */
function printedStat(
  faceValue: string | undefined,
  cardValue: string | undefined
): string | null {
  return (faceValue ?? cardValue ?? null) || null;
}

/**
 * The printing columns of a row swapped to `printing`. Its two prices follow the
 * rule an added card follows (`makeDeckCard`): Scryfall's USD and EUR prices
 * read through `priceUsdOf` and `priceEurOf`, each `null` when Scryfall has none
 * or sends a string that is not a price, never 0, `NaN`, the previous price or
 * the other currency converted (I-96).
 *
 * @param printing - the printing the row changes to
 * @param printingSource - why it does
 * @returns the row's new printing columns
 */
export function printingColumns(
  printing: ScryfallCard,
  printingSource: PrintingSource
): PrintingColumns {
  return {
    scryfallId: printing.id,
    imageUri: getCardImageUri(printing, "grid"),
    artCropUri: getCardImageUri(printing, "art"),
    price: priceUsdOf(printing),
    priceEur: priceEurOf(printing),
    printingSource,
  };
}

/**
 * A row in another printing. The faces of a double-faced card carry images of
 * their own, which the screen shows in place of the row's: they change too.
 *
 * @param card - the row
 * @param columns - the printing it changes to
 * @returns the row, everything but its printing kept
 */
export function inPrinting(card: DeckCard, columns: PrintingColumns): DeckCard {
  const { cardFaces, ...row } = card;
  if (!cardFaces) return { ...row, ...columns };
  const [front, back] = cardFaces;
  const { scryfallId, imageUri, artCropUri } = columns;
  return {
    ...row,
    ...columns,
    cardFaces: [
      { ...front, imageUri, artCropUri },
      {
        ...back,
        imageUri: buildScryfallImageUrl(scryfallId, "grid", "back"),
        artCropUri: buildScryfallImageUrl(scryfallId, "art", "back"),
      },
    ],
  };
}

/**
 * The text of a card Scryfall sends without one, because it prints it part by part: a
 * double-faced card's faces (CR 712.1), or the two parts of a split, flip, adventurer or
 * preparation card (CR 709, 710, 716, 723). They are joined as a stored `Front // Back` field,
 * the only text a saved row keeps; `rebuildCardFaces` and Deck Lab split it again.
 *
 * A reversible card prints one card on both sides, so its text is kept once: read twice, it
 * would make twice its tokens.
 *
 * @param card - a card Scryfall sends without a text
 * @returns the parts' texts, or `""` when it has no parts either
 */
function textOfParts(card: ScryfallCard): string {
  const parts = card.card_faces ?? [];
  const sameCard = parts.every((part) => part.name === parts[0]?.name);
  return (sameCard ? parts.slice(0, 1) : parts)
    .map((part) => part.oracle_text ?? "")
    .join(" // ");
}

/**
 * A card's type line and mana value. `ScryfallCard` says both are always sent, but a reversible
 * card has them on its sides only (recorded in `scryfall/fixtures/catalog-cards-v1.ts`). Its two
 * sides are the same card, so one answers for it.
 *
 * @param card - a card as Scryfall sends it
 * @returns the card's own fields, else its first side's; `""` and 0 when neither has them
 */
function typeAndManaValueOf(
  card: ScryfallCard
): Pick<DeckCard, "typeLine" | "cmc"> {
  const sent: Partial<Pick<ScryfallCard, "type_line" | "cmc">> = card;
  const side = card.card_faces?.[0];
  return {
    typeLine: sent.type_line ?? side?.type_line ?? "",
    cmc: sent.cmc ?? side?.cmc ?? 0,
  };
}

/**
 * Turns a Scryfall card into the deck card the store keeps.
 *
 * The printing is held in `scryfallId` from the start, as a loaded row holds
 * it. `id` is provisional: the printing's id until the save answers, then the
 * saved row's id, which the store swaps in with `{ ...row, id }`. A guest
 * row keeps the printing's id, since the guest deck addresses rows by
 * printing. Without `scryfallId`, every `scryfallId ?? id` read took a signed-in
 * player's row id for a printing until the next reload (I-01).
 *
 * The Game Changer mark and the Commander ban come from the card's own data, so a row made outside
 * the builder, which holds no list of either, still tells what the card is (I-48 requirement 2.2).
 *
 * @param scryfallCard - card returned by Scryfall
 * @returns a main-deck card with quantity 1, addressed by its printing until saved
 */
export function makeDeckCard(scryfallCard: ScryfallCard): DeckCard {
  const cardFaces = buildCardFaces(scryfallCard);
  const face0 = scryfallCard.card_faces?.[0];
  const backType = cardFaces?.[1].typeLine ?? "";
  return {
    id: scryfallCard.id,
    scryfallId: scryfallCard.id,
    name: scryfallCard.name,
    manaCost: scryfallCard.mana_cost ?? cardFaces?.[0].manaCost ?? "",
    ...typeAndManaValueOf(scryfallCard),
    oracleText: scryfallCard.oracle_text ?? textOfParts(scryfallCard),
    colorIdentity: scryfallCard.color_identity,
    isGameChanger: scryfallCard.game_changer === true,
    isBanned: scryfallCard.legalities?.commander === "banned",
    price: priceUsdOf(scryfallCard),
    priceEur: priceEurOf(scryfallCard),
    imageUri: cardFaces?.[0].imageUri ?? getCardImageUri(scryfallCard, "grid"),
    artCropUri:
      cardFaces?.[0].artCropUri ?? getCardImageUri(scryfallCard, "art"),
    category: categorizeDfcCard(scryfallCard),
    power: printedStat(face0?.power, scryfallCard.power),
    toughness: printedStat(face0?.toughness, scryfallCard.toughness),
    quantity: 1,
    zone: "main",
    layout: scryfallCard.layout,
    cardFaces,
    isFlexibleLand:
      cardFaces !== undefined &&
      scryfallCard.layout === "modal_dfc" &&
      backType.toLowerCase().includes("land"),
  };
}

/**
 * Splits a stored `Front // Back` field, leaving the back empty when it is single-faced.
 *
 * @param value - stored name, type, text, or mana cost
 * @returns the front and back halves
 */
function splitFaceField(value: string): readonly [string, string] {
  if (!value.includes(" // ")) return [value, ""];
  const [front, back] = value.split(" // ");
  return [front ?? "", back ?? ""];
}

/**
 * One face rebuilt from the stored halves and Scryfall's face image URL.
 *
 * @param scryfallId - printing id used in the image URL
 * @param side - front or back
 * @param fields - text stored for that face
 * @returns the face
 */
function storedFace(
  scryfallId: string,
  side: "front" | "back",
  fields: {
    readonly name: string;
    readonly manaCost: string;
    readonly typeLine: string;
    readonly oracleText: string;
  }
): CardFace {
  return {
    name: fields.name,
    manaCost: fields.manaCost,
    typeLine: fields.typeLine,
    oracleText: fields.oracleText,
    imageUri: buildScryfallImageUrl(scryfallId, "grid", side),
    artCropUri: buildScryfallImageUrl(scryfallId, "art", side),
  };
}

/** An adventurer card's second part (CR 716), or an omen card's (CR 721): Scryfall lays both out alike. */
const SPELL_PART_TYPE = /— (?:Adventure|Omen)\b/;

/** The first half of a flip card says when to flip it (CR 710.1): "flip this creature". */
const FLIPS_ITSELF = /\bflip (?:this creature|it|[A-Z])|\bflipped\b/;

/**
 * Whether a stored `Front // Back` row is a card printed on one side, so it has no back to show.
 * The row keeps no layout, but its fields tell:
 * - Scryfall joins the costs of a split, adventurer or preparation card ("{2}{R} // {1}{R}"); a
 *   double-faced card has no cost of its own, so its row keeps the front's alone;
 * - a land with an adventure has one cost, and "Adventure" in its second type;
 * - a flip card has one cost, and its first half says when to flip it;
 * - a row with a cost and no text was saved before such cards kept their text (2026-12-20). With no
 *   cost either, it came from a community package, which wrote neither, so it tells nothing.
 *
 * Checked on 2026-12-20 against Scryfall's Commander-legal cards: the 360 printed on one side are
 * all found, and of the 566 double-faced ones only four are taken for them, reversible cards whose
 * two sides are the same card (Yargle, Glutton of Urborg, which has no text, and three omens).
 */
function isPrintedOnOneSide(row: {
  readonly typeLine: string;
  readonly manaCost: string;
  readonly oracleText: string;
}): boolean {
  const [, secondCost] = splitFaceField(row.manaCost);
  const [frontText] = splitFaceField(row.oracleText);
  return (
    secondCost !== "" ||
    SPELL_PART_TYPE.test(row.typeLine) ||
    FLIPS_ITSELF.test(frontText) ||
    (row.oracleText === "" && row.manaCost !== "")
  );
}

/**
 * Rebuilds a double-faced card's faces from its stored `Front // Back` fields, each with
 * Scryfall's image of that side.
 *
 * @param scryfallId - printing id
 * @param name - stored card name
 * @param typeLine - stored type line
 * @param manaCost - stored mana cost
 * @param oracleText - stored oracle text
 * @returns both faces, or undefined when the card has one side: one name, or two parts printed on
 *   the same side
 */
export function rebuildCardFaces(
  scryfallId: string,
  name: string,
  typeLine: string,
  manaCost: string,
  oracleText: string
): [CardFace, CardFace] | undefined {
  if (!name.includes(" // ")) return undefined;
  if (isPrintedOnOneSide({ typeLine, manaCost, oracleText })) return undefined;
  const [frontName, backName] = splitFaceField(name);
  const [frontType, backType] = splitFaceField(typeLine);
  const [frontOracle, secondOracle] = splitFaceField(oracleText);
  // The same card on both sides keeps its text once (`textOfParts`)
  const backOracle = backName === frontName ? frontOracle : secondOracle;
  const [frontMana, backMana] = splitFaceField(manaCost);
  return [
    storedFace(scryfallId, "front", {
      name: frontName,
      manaCost: frontMana,
      typeLine: frontType,
      oracleText: frontOracle,
    }),
    storedFace(scryfallId, "back", {
      name: backName,
      manaCost: backMana,
      typeLine: backType,
      oracleText: backOracle,
    }),
  ];
}
