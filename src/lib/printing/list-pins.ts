/**
 * A player's pins as Settings → Printings lists them (I-57 slice 11).
 *
 * Deck building, server only.
 *
 * @module printing/list-pins
 */
import "server-only";
import { getCardImageUri } from "@/lib/scryfall/images";
import { readPinnedCards } from "./pinned-cards";
import type { ListedPin } from "./printing-pin";
import { readPins } from "./printing-pin-store";

/**
 * @param userId - the signed-in player
 * @returns every pin, by card name, those Scryfall does not describe included
 * @throws when the pins cannot be read
 */
export async function listPins(userId: string): Promise<readonly ListedPin[]> {
  const pins = await readPins(userId);
  const readOf = await readPinnedCards(
    pins.map(({ scryfallId }) => scryfallId)
  );
  return pins.map((pin) => {
    const read = readOf(pin.scryfallId);
    const card = read.state === "served" ? read.card : null;
    return {
      ...pin,
      state: read.state,
      setName: card?.set_name ?? "",
      imageUri: card ? getCardImageUri(card, "grid") : "",
    };
  });
}
