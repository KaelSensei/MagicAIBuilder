/**
 * The fingerprint of a deck's main build (I-55 4.8): what a build write names, so that one computed
 * against a main build that moved since is refused.
 *
 * Deck building, server only for its hash. It covers what a build's changes are compared with: each
 * card's zone, command-zone role, name, printing and copies. The order of the rows, the notes,
 * categories, prices and card data are not part of it. `Deck.version` cannot stand in: it also
 * moves for a note, a category or a theme.
 *
 * @module deck/builds/main-fingerprint
 */
import { createHash } from "node:crypto";
import {
  commandSlotOf,
  type CommandSlotFlags,
} from "@/lib/deck/bulk-edit-command-zone";
import { normalizeImportedName } from "@/lib/scryfall/name-index";
import { compareCodeUnits } from "@/lib/text/code-unit-order";

/** What the fingerprint reads of a deck row. */
export interface FingerprintRow extends CommandSlotFlags {
  readonly zone: string;
  readonly name: string;
  readonly scryfallId: string;
  readonly quantity: number;
}

/**
 * @param rows - every row of the deck, in any order
 * @returns 64 hexadecimal characters
 */
export function mainFingerprint(rows: readonly FingerprintRow[]): string {
  const copies = new Map<string, number>();
  for (const row of rows) {
    const key = JSON.stringify([
      row.zone,
      commandSlotOf(row),
      normalizeImportedName(row.name),
      row.scryfallId,
    ]);
    copies.set(key, (copies.get(key) ?? 0) + row.quantity);
  }
  const entries = [...copies]
    .map((entry) => JSON.stringify(entry))
    .toSorted(compareCodeUnits);
  return createHash("sha256").update(entries.join("\n")).digest("hex");
}
