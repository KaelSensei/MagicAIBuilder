/**
 * The objects of a Tabletop Simulator file this app writes: a card, and a
 * pile of cards.
 *
 * Deck interchange, pure. Field names, types and defaults come from the
 * game's own documentation of the classes it saves
 * (https://kb.tabletopsimulator.com/custom-content/save-file-format/, read
 * 2026-12-20); a field left out here has the default that page gives it. What
 * the page does not say (a two-sided card's second state, a lone card's name,
 * the turn of a hidden pile) was read in an open-source converter whose files
 * the game loads (https://github.com/jeandeaual/tts-deckconverter,
 * `tts/builder.go`, read 2026-12-20). Not responsible for which cards go
 * where (`tabletop-simulator.ts`).
 *
 * @module deck/exports/tabletop-objects
 */
import type { CardPicture } from "@/lib/scryfall/card-pictures";
import { SITE_ORIGIN } from "@/lib/site-origin";
import { FAN_CONTENT_NOTICE } from "@/lib/fan-content-notice";

/**
 * The back of every card: a neutral one drawn for the product, never the
 * Magic card back (I-50 requirement 4.5). It is a PNG, because the game loads
 * PNG and JPG only
 * (https://kb.tabletopsimulator.com/custom-content/asset-creation/, read
 * 2026-12-20), and on the production address, because the game loads it long
 * after the visit that made the file.
 */
const CARD_BACK_URL = `${SITE_ORIGIN}/images/tabletop-card-back.png`;

/** One picture of `CustomDeck`: a sheet of a single card. */
interface CardSheet {
  readonly FaceURL: string;
  readonly BackURL: string;
  readonly NumWidth: 1;
  readonly NumHeight: 1;
  /** In a hand, the other players see the back. */
  readonly BackIsHidden: true;
}

/** Pictures by number; a card's id is its picture's number times 100. */
type CardSheets = Readonly<Record<string, CardSheet>>;

/** Where an object lies, and which way it faces. */
export interface TablePlace {
  readonly posX: number;
  readonly posY: number;
  readonly posZ: number;
  readonly rotX: number;
  readonly rotY: number;
  readonly rotZ: number;
  readonly scaleX: number;
  readonly scaleY: number;
  readonly scaleZ: number;
}

/** The fields a card and a pile share. */
interface TableObject {
  readonly Transform: TablePlace;
  readonly Nickname: string;
  readonly Description: string;
  readonly ColorDiffuse: typeof CARD_TINT;
  /**
   * Whether a face-down object shows a question mark instead of its name and
   * description: on for a card, so a hidden card stays hidden; off for a pile,
   * whose name tells the library from the sideboard and Considering.
   */
  readonly HideWhenFaceDown: boolean;
  /** Whether the object goes into a player's hand. */
  readonly Hands: boolean;
  readonly CustomDeck: CardSheets;
}

/** One card, with its back as a second state when it is printed on both sides. */
export interface TableCard extends TableObject {
  readonly Name: "CardCustom";
  readonly CardID: number;
  readonly States?: { readonly "2": TableCard };
}

/** A pile of two cards or more. */
export interface TablePile extends TableObject {
  readonly Name: "Deck";
  readonly DeckIDs: readonly number[];
  readonly ContainedObjects: readonly TableCard[];
}

/** The tint the game gives a new card, which leaves its picture as it is. */
const CARD_TINT = { r: 0.713235259, g: 0.713235259, b: 0.713235259 } as const;

/** Between two objects' centres: a card is a little over 2 units wide. */
const OBJECT_SPACING = 3;

/**
 * The place of the `index`th object of a row, upright for the player at the
 * table's near side.
 *
 * @param index - 0 for the first object, on the left
 * @param facing - which side of the cards shows
 */
export function rowPlace(index: number, facing: "up" | "down"): TablePlace {
  return {
    posX: index * OBJECT_SPACING,
    posY: 1,
    posZ: 0,
    rotX: 0,
    rotY: 180,
    rotZ: facing === "up" ? 0 : 180,
    scaleX: 1,
    scaleY: 1,
    scaleZ: 1,
  };
}

/** What a card's object needs of the card. */
export interface PicturedTableCard {
  /** The name the game shows over the card. */
  readonly name: string;
  /** Scryfall's pictures, front first; with none, the card shows its back on both sides. */
  readonly pictures: readonly CardPicture[];
}

/** A card with no picture: the plain back, under the card's name. */
const NO_PICTURE: CardPicture = { imageUrl: CARD_BACK_URL, artist: null };

/** The text under a card's name: who drew it, then the Fan Content notice (4.3). */
function captionOf(picture: CardPicture): string {
  return [
    ...(picture.artist === null ? [] : [`Illustrated by ${picture.artist}`]),
    FAN_CONTENT_NOTICE,
  ].join("\n");
}

/**
 * The object of one copy of a card.
 *
 * @param card - its name and pictures
 * @param nextSheet - gives each side a number no other side of the file has
 * @param place - where it lies
 */
export function tableCard(
  card: PicturedTableCard,
  nextSheet: () => number,
  place: TablePlace
): TableCard {
  const sideOf = (picture: CardPicture): TableCard => {
    const sheet = nextSheet();
    return {
      Name: "CardCustom",
      Transform: place,
      Nickname: card.name,
      Description: captionOf(picture),
      ColorDiffuse: CARD_TINT,
      HideWhenFaceDown: true,
      Hands: true,
      CardID: sheet * 100,
      CustomDeck: {
        [sheet]: {
          FaceURL: picture.imageUrl,
          BackURL: CARD_BACK_URL,
          NumWidth: 1,
          NumHeight: 1,
          BackIsHidden: true,
        },
      },
    };
  };
  const [front = NO_PICTURE, back] = card.pictures;
  const object = sideOf(front);
  return back ? { ...object, States: { "2": sideOf(back) } } : object;
}

/**
 * The object of a pile.
 *
 * @param name - the name the game shows over the pile
 * @param cards - its cards, one entry per copy, two or more: the game has no
 *   pile of one card
 * @param place - where it lies
 */
export function tablePile(
  name: string,
  cards: readonly TableCard[],
  place: TablePlace
): TablePile {
  return {
    Name: "Deck",
    Transform: place,
    Nickname: name,
    Description: FAN_CONTENT_NOTICE,
    ColorDiffuse: CARD_TINT,
    HideWhenFaceDown: false,
    Hands: false,
    DeckIDs: cards.map((card) => card.CardID),
    CustomDeck: Object.fromEntries(
      cards.flatMap((card) => Object.entries(card.CustomDeck))
    ),
    ContainedObjects: cards,
  };
}
