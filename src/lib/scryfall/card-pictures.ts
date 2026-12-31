/**
 * The pictures of a printing that another program may link to: one per side
 * of the card (I-50 requirements 4.1, 4.2 and 4.7).
 *
 * Card catalog, pure. A file this app writes, such as a Tabletop Simulator
 * deck, outlives the visit that made it, and a chat app shows a link's preview
 * outside the site (I-46 requirement 2.2), so both get only the picture
 * Scryfall keeps: the JPEG once called `normal` (488×680), now `jpeg`. The
 * larger JPEG and the hotlinked PNG stop on 2027-01-01 (`types.ts`), and the
 * WebP versions the app itself shows (`images.ts`) are not a format every
 * program reads. Not responsible for the pictures the app shows.
 *
 * @module scryfall/card-pictures
 */
import { SCRYFALL_IMAGE_HOST } from "./constants";
import type { ScryfallImageUris } from "./types";

/** One side of a card, as Scryfall pictures it. */
export interface CardPicture {
  /** The whole card's JPEG, exactly as Scryfall wrote its address. */
  readonly imageUrl: string;
  /** Who drew this side; null when Scryfall does not say. */
  readonly artist: string | null;
}

/** What Scryfall says of one picture: a card's own, or one of its faces'. */
interface PicturedSide {
  readonly artist?: string | null;
  readonly image_uris?: ScryfallImageUris | null;
}

/** The fields of a Scryfall card this module reads. */
export interface PicturedCard extends PicturedSide {
  /**
   * `missing` and `placeholder` mean Scryfall has no picture of this printing
   * (https://scryfall.com/docs/api/images, read 2026-11-10).
   */
  readonly image_status?: string | null;
  readonly card_faces?: readonly PicturedSide[] | null;
}

const NO_PICTURE_STATUSES: ReadonlySet<string> = new Set([
  "missing",
  "placeholder",
]);

/**
 * The printing's pictures, front first.
 *
 * A card printed on both sides has two. A split, adventure or flip card has
 * two faces and one picture, and a meld card's back is another card.
 *
 * @param card - the Scryfall card, checked by the caller to be one; its
 *   addresses are checked here
 * @returns the front, then the back when it has its own picture; empty when
 *   Scryfall has no picture of the front, so a back is never taken for it
 */
export function cardPictures(card: PicturedCard): readonly CardPicture[] {
  if (card.image_status && NO_PICTURE_STATUSES.has(card.image_status)) {
    return [];
  }
  const sides = card.image_uris ? [card] : (card.card_faces ?? []);
  const [front, back] = sides.map(pictureOf);
  if (!front) return [];
  return back ? [front, back] : [front];
}

/**
 * Pixels of the JPEG {@link linkableCardPicture} names, the same for every card
 * (three measured on 2026-12-31). An art crop has no such size: a split card's
 * is 808×280 where most are 626×457.
 */
export const CARD_PICTURE_SIZE = { width: 488, height: 680 } as const;

/** `/{version}/{face}/{a}/{b}/{id}.{ext}`, Scryfall's path to any version of a picture. */
const CARD_PICTURE_PATH =
  /^\/[a-z_]+(\/(?:front|back)\/[\da-f]\/[\da-f]\/[\da-f-]+)\.(?:jpg|png|webp)$/;

/**
 * The picture to link to for a card whose row stores one version's address, as
 * a deck row does: the same face's JPEG, whichever version is stored.
 *
 * @param storedUrl - the address as stored, unchecked
 * @returns the JPEG's address, `CARD_PICTURE_SIZE` large; null when the row
 *   stores no picture, or one that is not a card's on Scryfall's image host
 */
export function linkableCardPicture(storedUrl: string): string | null {
  if (!isScryfallImage(storedUrl)) return null;
  const { origin, pathname, search } = new URL(storedUrl);
  const picture = CARD_PICTURE_PATH.exec(pathname)?.[1];
  return picture === undefined
    ? null
    : `${origin}/normal${picture}.jpg${search}`;
}

function pictureOf(side: PicturedSide): CardPicture | null {
  const imageUrl = side.image_uris?.jpeg ?? side.image_uris?.normal;
  if (imageUrl === undefined || !isScryfallImage(imageUrl)) return null;
  return { imageUrl, artist: side.artist || null };
}

/** Whether an address is an encrypted one on Scryfall's image host. */
function isScryfallImage(address: string): boolean {
  if (!URL.canParse(address)) return false;
  const { protocol, hostname } = new URL(address);
  return protocol === "https:" && hostname === SCRYFALL_IMAGE_HOST;
}
