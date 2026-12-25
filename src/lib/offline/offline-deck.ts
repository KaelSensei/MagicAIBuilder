/**
 * What a saved deck holds (I-19 requirement 1.2). Pure.
 *
 * The table view (`deck/table-deck`), with each card's text, both faces of a
 * double-faced card, the sideboard, the primer and the tokens and game pieces
 * the deck needs. It names every field it copies, so the owner's notes, budget,
 * prices and sharing never reach the device's files.
 *
 * @module offline/offline-deck
 */
import type { ApiDeck, ApiDeckCard } from "@/lib/db/deck-api";
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import { gamePiecesOf, type GamePieceEntry } from "@/lib/deck/game-pieces";
import { rebuildCardFaces } from "@/lib/deck/store-card-faces";
import { tableDeckOf, type TableDeck } from "@/lib/deck/table-deck";
import type { TableCard } from "@/lib/deck/table-deck-groups";
import {
  buildTokenLibrary,
  type TokenLibraryEntry,
} from "@/lib/deck/token-library";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";

/** One face of a card, as a player reads it (CR 712.1). */
export interface OfflineCardFace {
  readonly name: string;
  readonly manaCost: string;
  readonly typeLine: string;
  readonly oracleText: string;
  /** Its picture's address; empty when the card has none. */
  readonly picture: string;
}

/** A card's text. A double-faced card has two faces, any other card one. */
export interface OfflineCard {
  /** The deck row's id, as in the table view. */
  readonly id: string;
  readonly name: string;
  /** Power and toughness (CR 208.1), such as "3/3"; null for a card without. */
  readonly size: string | null;
  readonly faces: readonly OfflineCardFace[];
}

/** A deck, whole enough to play from. */
export interface OfflineDeck {
  readonly id: string;
  readonly name: string;
  /** The command zone and the main deck. */
  readonly table: TableDeck;
  /** In alphabetical order; the maybeboard is left out. */
  readonly sideboard: readonly TableCard[];
  /** The text of every card of the table view and the sideboard. */
  readonly cards: readonly OfflineCard[];
  /** The owner's Markdown; empty when there is none. */
  readonly primer: string;
  readonly tokens: readonly TokenLibraryEntry[];
  readonly pieces: readonly GamePieceEntry[];
}

/** The row with the faces of a double-faced card and its picture's current address. */
function withFaces(row: ApiDeckCard): ApiDeckCard {
  return {
    ...row,
    imageUri: normalizeScryfallImageUrl(row.imageUri),
    cardFaces: rebuildCardFaces(
      row.scryfallId,
      row.name,
      row.typeLine,
      row.manaCost,
      row.oracleText
    ),
  };
}

function facesOf(row: ApiDeckCard): readonly OfflineCardFace[] {
  const faces = row.cardFaces ?? [row];
  return faces.map(
    ({ name, manaCost, typeLine, oracleText, imageUri }, index) => ({
      name,
      manaCost,
      typeLine,
      oracleText,
      // The front face shows the picture the deck chose, as the table view does.
      picture: index === 0 ? row.imageUri || imageUri : imageUri,
    })
  );
}

function offlineCardOf(row: ApiDeckCard): OfflineCard {
  return {
    id: row.id,
    name: row.name,
    size: row.power && row.toughness ? `${row.power}/${row.toughness}` : null,
    faces: facesOf(row),
  };
}

function sideboardOf(rows: readonly ApiDeckCard[]): readonly TableCard[] {
  return rows
    .filter((row) => row.zone === "sideboard" && commandSlotOf(row) === null)
    .map(({ id, name, quantity, imageUri }) => ({
      id,
      name,
      quantity,
      imageUri,
    }))
    .sort((left, right) => left.name.localeCompare(right.name, "en"));
}

/**
 * Builds what is saved from the owner's whole deck.
 *
 * @param deck - the deck as `GET /api/decks/[id]` answers it
 */
export function offlineDeckOf(deck: ApiDeck): OfflineDeck {
  const rows = deck.cards
    .filter((row) => row.zone !== "maybeboard")
    .map(withFaces);
  return {
    id: deck.id,
    name: deck.name,
    table: tableDeckOf({ name: deck.name, cards: rows }),
    sideboard: sideboardOf(rows),
    cards: rows.map(offlineCardOf),
    primer: deck.description.trim(),
    tokens: buildTokenLibrary(rows),
    pieces: gamePiecesOf(rows),
  };
}

/** The address of every picture the deck shows, each once. */
export function pictureUrlsOf(deck: OfflineDeck): ReadonlySet<string> {
  return new Set(
    deck.cards
      .flatMap(({ faces }) => faces.map(({ picture }) => picture))
      .filter((picture) => picture !== "")
  );
}

/**
 * The deck with its pictures read from the device.
 *
 * @param deck - the saved deck
 * @param local - each saved picture's address on the device, by its address on
 *   the site; a picture that is not there is left out, so its card shows as text
 */
export function withLocalPictures(
  deck: OfflineDeck,
  local: ReadonlyMap<string, string>
): OfflineDeck {
  const localOf = (address: string) => local.get(address) ?? "";
  const onDevice = (card: TableCard): TableCard => ({
    ...card,
    imageUri: localOf(card.imageUri),
  });
  return {
    ...deck,
    table: {
      ...deck.table,
      commandZone: deck.table.commandZone.map(({ slot, card }) => ({
        slot,
        card: onDevice(card),
      })),
      groups: deck.table.groups.map((group) => ({
        ...group,
        cards: group.cards.map(onDevice),
      })),
    },
    sideboard: deck.sideboard.map(onDevice),
    cards: deck.cards.map((card) => ({
      ...card,
      faces: card.faces.map((face) => ({
        ...face,
        picture: localOf(face.picture),
      })),
    })),
  };
}
