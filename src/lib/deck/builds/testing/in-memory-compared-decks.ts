/**
 * The decks of players in memory, as the search for near duplicates reads them.
 *
 * Deck building, test kit. It passes the contract of the Prisma adapter.
 *
 * @module deck/builds/testing/in-memory-compared-decks
 */
import { commandSlotOf } from "@/lib/deck/bulk-edit-command-zone";
import type { ComparedDecks } from "@/lib/deck/builds/find-near-duplicates";
import type { MainDeckRow } from "@/lib/deck/builds/near-duplicates";

/** A stored deck, whoever owns it. */
export interface HeldComparedDeck {
  readonly userId: string;
  readonly id: string;
  readonly name: string;
  readonly format: string;
  readonly rows: readonly MainDeckRow[];
}

/** The port, and each read of cards made through it: the decks it asked for. */
export interface InMemoryComparedDecks {
  readonly decks: ComparedDecks;
  readonly cardReads: readonly (readonly string[])[];
}

/** @param held - every player's decks, each player's last edited first */
export function inMemoryComparedDecks(
  held: readonly HeldComparedDeck[]
): InMemoryComparedDecks {
  const cardReads: (readonly string[])[] = [];
  const ofPlayer = (player: string) =>
    held.filter(({ userId }) => userId === player);
  return {
    cardReads,
    decks: {
      lastEdited: async (userId, limit) =>
        ofPlayer(userId)
          .slice(0, limit)
          .map(({ id, name, format, rows }) => ({
            id,
            name,
            format,
            commanders: rows
              .filter((row) =>
                ["commander", "partner"].includes(commandSlotOf(row) ?? "")
              )
              .map((row) => row.name),
          })),
      mainDeckRows: async (userId, deckIds) => {
        cardReads.push(deckIds);
        return ofPlayer(userId)
          .filter(({ id }) => deckIds.includes(id))
          .flatMap(({ id: deckId, rows }) =>
            rows
              .filter(({ zone }) => zone === "main")
              .map((row) => ({ ...row, deckId }))
          );
      },
    },
  };
}
