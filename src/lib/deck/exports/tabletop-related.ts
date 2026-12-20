/**
 * What the printings related to a deck's cards put on a Tabletop Simulator
 * table: the tokens and game helpers its cards make (I-50 requirement 4.6),
 * and the back of a meld card (4.4).
 *
 * Deck interchange, pure. The related printings and their pictures come from
 * the export context (`CardPlatformInfo.related`, read from Scryfall's
 * `all_parts`), not from the Oracle-text token checklist of I-01, which names
 * no printing and so no picture. Not responsible for where the pile lies
 * (`tabletop-simulator.ts`) or the shape of its objects
 * (`tabletop-objects.ts`).
 *
 * @module deck/exports/tabletop-related
 */
import type { DeckCard } from "@/lib/deck/types";
import type { CardPicture } from "@/lib/scryfall/card-pictures";
import type { RelatedCard } from "@/lib/scryfall/related-cards";
import { platformFactsOf, type ExportContext } from "./contract";
import type { PicturedTableCard } from "./tabletop-objects";

/**
 * The pieces `cards` bring to the table, in the cards' order, each with the
 * pictures of its own printing. A piece two cards bring lies once, even in
 * two printings: pieces are told apart by their Oracle id, so a white and a
 * red Soldier both lie, and the first printing is kept. A printing whose
 * facts were not read (past the related read's cap, or refused) has no Oracle
 * id: it lies under its name, unless a piece of that name was read.
 *
 * @param cards - the cards the file holds, in file order
 * @param context - the facts of the cards' printings and of their pieces
 * @returns one card per distinct piece; a piece whose facts were not read
 *   has no picture
 */
export function tablePieces(
  cards: readonly DeckCard[],
  context: ExportContext
): readonly PicturedTableCard[] {
  const pieces = cards.flatMap((card) => piecesOf(card, context));
  const readNames = new Set(
    pieces
      .filter((piece) => platformFactsOf(piece, context) !== undefined)
      .map(({ name }) => name)
  );
  const kept = new Map<string, PicturedTableCard>();
  for (const piece of pieces) {
    const facts = platformFactsOf(piece, context);
    if (facts === undefined && readNames.has(piece.name)) continue;
    const key = facts?.oracleId ?? `name:${piece.name}`;
    if (kept.has(key)) continue;
    kept.set(key, { name: piece.name, pictures: facts?.pictures ?? [] });
  }
  return [...kept.values()];
}

/**
 * The pictures of `card`'s printing, front first; none when its facts were
 * not read. A meld card is printed on one side: its back is the front of the
 * card it melds into (4.4), when that card's facts hold a picture.
 *
 * @param card - a card the file holds
 * @param context - the facts of the card's printing and of its meld result
 */
export function tableCardPictures(
  card: DeckCard,
  context: ExportContext
): readonly CardPicture[] {
  const facts = platformFactsOf(card, context);
  const pictures = facts?.pictures ?? [];
  const meldResult = facts?.related.find(({ role }) => role === "meldResult");
  if (pictures.length !== 1 || meldResult === undefined) return pictures;
  const [meldFront] = platformFactsOf(meldResult, context)?.pictures ?? [];
  return meldFront === undefined ? pictures : [...pictures, meldFront];
}

/** The pieces one card's printing brings; none when its facts were not read. */
function piecesOf(
  card: DeckCard,
  context: ExportContext
): readonly RelatedCard[] {
  const related = platformFactsOf(card, context)?.related ?? [];
  return related.filter(({ role }) => role === "piece");
}
