/**
 * The printings a printing brings to the table besides itself (I-50
 * requirements 4.4 and 4.6): the tokens and game helpers it makes, and the
 * card it melds into.
 *
 * Card catalog, pure. Read from Scryfall's `all_parts`
 * (https://scryfall.com/docs/api/cards, "Related Card Objects", read
 * 2026-12-20). Not responsible for reading the related printings themselves
 * (`card-platform-lookup.ts`) or laying them on a table
 * (`deck/exports/tabletop-simulator.ts`).
 *
 * @module scryfall/related-cards
 */
import { isRecord } from "@/lib/guards";
import { isScryfallId } from "./scryfall-id";

/**
 * One printing related to another.
 *
 * - `piece`: a token, emblem, dungeon or designation card the printing makes
 *   or refers to, which a table keeps beside the deck.
 * - `meldResult`: the card the printing melds into, whose front is the back
 *   of the meld pair's cards.
 */
export interface RelatedCard {
  readonly role: "piece" | "meldResult";
  readonly scryfallId: string;
  /** Scryfall's name of the related printing, such as "Treasure". */
  readonly name: string;
}

/**
 * The related cards of one printing, in the order Scryfall lists them, each
 * printing once.
 *
 * @param card - the printing; its `all_parts` is untrusted, and an entry
 *   that is not a related card object is skipped
 * @returns the related cards; empty when Scryfall gives none
 */
export function relatedCards(card: {
  readonly id: string;
  readonly all_parts?: unknown;
}): readonly RelatedCard[] {
  if (!Array.isArray(card.all_parts)) return [];
  const byId = new Map<string, RelatedCard>();
  for (const entry of card.all_parts) {
    const related = relatedCardOf(entry, card.id);
    if (related !== null && !byId.has(related.scryfallId)) {
      byId.set(related.scryfallId, related);
    }
  }
  return [...byId.values()];
}

/**
 * The related card an entry names; null for the printing itself, and for an
 * entry with no Scryfall id or name: its id becomes a card cache key and a
 * collection request's identifier.
 */
function relatedCardOf(entry: unknown, ownId: string): RelatedCard | null {
  if (!isRecord(entry)) return null;
  const { id, name } = entry;
  if (typeof id !== "string" || !isScryfallId(id)) return null;
  if (typeof name !== "string" || id === ownId) return null;
  const role = roleOf(entry);
  return role === null ? null : { role, scryfallId: id, name };
}

/**
 * What a related part is to the table, by Scryfall's `component`: a token is
 * a piece, a meld result the meld card's back. A `combo_piece` is any card
 * the printing names or is named by, so only a game helper among them is a
 * piece; `meld_part`, the other half of a meld pair, is a card of its own.
 */
function roleOf(entry: Record<string, unknown>): RelatedCard["role"] | null {
  switch (entry.component) {
    case "token":
      return "piece";
    case "meld_result":
      return "meldResult";
    case "combo_piece":
      return isGameHelper(entry) ? "piece" : null;
    default:
      return null;
  }
}

/**
 * The type line of one face of a game helper: an emblem, a dungeon, or a
 * card with no other type, such as The Monarch or The Initiative.
 */
const GAME_HELPER_FACE = /^(?:Emblem|Dungeon)(?: — .+)?$|^Card$/;

/**
 * A checklist card's name: "Innistrad Checklist", or "Shadows over Innistrad
 * Checklist 2" in a set with two (Arlinn Kord's related parts, read on
 * Scryfall 2026-12-20).
 */
const CHECKLIST_NAME = /\bChecklist(?: \d+)?$/;

/**
 * Whether a related part is a game helper: every face of its type line (faces
 * split on " // ") is a helper's, and it is not a checklist card, whose type
 * line is also "Card" but which stands in for a double-faced card in a
 * booster.
 */
function isGameHelper(entry: Record<string, unknown>): boolean {
  const { name, type_line: typeLine } = entry;
  if (typeof typeLine !== "string") return false;
  if (typeof name === "string" && CHECKLIST_NAME.test(name)) return false;
  return typeLine.split(" // ").every((face) => GAME_HELPER_FACE.test(face));
}
