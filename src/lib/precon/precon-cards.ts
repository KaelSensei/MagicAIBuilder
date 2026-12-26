/**
 * The cards behind the catalogue's printing ids, read for the pages that show
 * them: one line side by side (I-106) and one deck's own page (I-17 slice 2).
 *
 * @module precon/precon-cards
 */
import type { PlatformCardReader } from "@/lib/scryfall/card-platform-lookup";
import { isScryfallCard } from "@/lib/scryfall/guards";
import { buildScryfallImageUrl, getCardImageUri } from "@/lib/scryfall/images";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { PreconCardLine, PreconVersion } from "./catalogue";

/** The cards read, by printing id. One that could not be read is absent. */
export type CardsById = ReadonlyMap<string, ScryfallCard>;

/** The face commander of one deck. */
export interface FaceCommander {
  /** As printed on the precon's card, or `null` when the card could not be read. */
  readonly name: string | null;
  readonly imageUri: string;
}

/** A list to read the cards of: a whole precon, or a part of one. */
interface PrintingList {
  readonly cards: readonly Pick<PreconCardLine, "scryfallId">[];
}

/** Every distinct printing of the lists, in one read; none when Scryfall refuses it. */
export async function readPreconCards(
  reader: PlatformCardReader,
  precons: readonly PrintingList[]
): Promise<CardsById> {
  const ids = new Set(
    precons.flatMap((precon) => precon.cards.map((card) => card.scryfallId))
  );
  const read = await reader.read([...ids]);
  if (read.kind === "blocked") return new Map();
  return new Map(
    read.cards.filter(isScryfallCard).map((card) => [card.id, card])
  );
}

/** @returns the set's name as Scryfall writes it, or `null` when no card of the set was read */
export function setNameOf(setCode: string, cards: CardsById): string | null {
  for (const card of cards.values()) {
    if (card.set === setCode.toLowerCase() && card.set_name)
      return card.set_name;
  }
  return null;
}

/**
 * The commander the box shows: the one the catalogue names, else the first of
 * the command zone. Its picture is addressed by printing id, so it shows even
 * when the card could not be read.
 */
export function faceCommanderOf(
  precon: PreconVersion,
  cards: CardsById
): FaceCommander {
  const commandZone = precon.cards.filter((card) => card.zone === "commander");
  const named = commandZone.find(
    ({ scryfallId }) =>
      cards.get(scryfallId)?.oracle_id === precon.commanderOracleId
  );
  const { scryfallId } = named ?? commandZone[0] ?? precon.cards[0];
  const card = cards.get(scryfallId);
  return card === undefined
    ? { name: null, imageUri: buildScryfallImageUrl(scryfallId) }
    : { name: card.name, imageUri: getCardImageUri(card) };
}
