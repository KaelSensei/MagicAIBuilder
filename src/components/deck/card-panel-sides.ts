/**
 * What the card panel reads on each printed side of a card (I-37 requirement
 * 6.2): its image, and the name, cost, type and Oracle text of each part.
 *
 * Deck building (ui), pure. A double-faced card has two sides (CR 712.1); a
 * split, flip or adventurer card has two parts on one side (CR 709, 710, 715),
 * which a deck row keeps joined as `Front // Back`.
 *
 * @module deck/card-panel-sides
 */
import type { CardFace, DeckCard } from "@/lib/deck/types";
import type { LocalizedCardText } from "@/lib/scryfall/localized";

/** One name and the text under it. */
export type CardPart = Readonly<
  Pick<CardFace, "name" | "manaCost" | "typeLine" | "oracleText">
>;

/** One printed side of a card. */
export interface CardSide {
  readonly imageUri: string;
  readonly parts: readonly CardPart[];
}

/** Scryfall joins the two names, costs, types and texts of a card with ` // `. */
const PART_SEPARATOR = " // ";

/** The parts of a card printed on one side: one, or two when its name has two. */
function partsOf(card: DeckCard): readonly CardPart[] {
  const { name, manaCost, typeLine, oracleText } = card;
  if (!name.includes(PART_SEPARATOR)) {
    return [{ name, manaCost, typeLine, oracleText }];
  }
  const costs = manaCost.split(PART_SEPARATOR);
  const types = typeLine.split(PART_SEPARATOR);
  const texts = oracleText.split(PART_SEPARATOR);
  return name.split(PART_SEPARATOR).map((partName, place) => ({
    name: partName,
    manaCost: costs[place] ?? "",
    typeLine: types[place] ?? "",
    oracleText: texts[place] ?? "",
  }));
}

/** The first part in the reader's language; a translation left blank keeps the English. */
function translated(
  part: CardPart,
  translation: LocalizedCardText | null
): CardPart {
  if (!translation) return part;
  return {
    ...part,
    name: translation.name || part.name,
    typeLine: translation.typeLine || part.typeLine,
    oracleText: translation.oracleText || part.oracleText,
  };
}

/**
 * The printed sides of a card, front first.
 *
 * @param card - the deck's row
 * @param translation - its printing in the reader's language, which gives the
 *   front's text and image and the back's name; null when there is none
 */
export function cardPanelSides(
  card: DeckCard,
  translation: LocalizedCardText | null
): readonly CardSide[] {
  const frontImage = translation?.imageUri || card.imageUri;
  if (card.cardFaces) {
    const [front, back] = card.cardFaces;
    return [
      { imageUri: frontImage, parts: [translated(front, translation)] },
      {
        imageUri: back.imageUri,
        parts: [{ ...back, name: translation?.backName ?? back.name }],
      },
    ];
  }
  const [first, ...others] = partsOf(card);
  return [
    {
      imageUri: frontImage,
      parts: [translated(first, translation), ...others],
    },
  ];
}
