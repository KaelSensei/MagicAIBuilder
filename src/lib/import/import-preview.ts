import { foundCopiesByZone } from "@/lib/deck/import-corrections";
import type { TaggedLine } from "@/lib/deck/line-marks";
import type { UrlImportResult } from "./url-import";
import type { ScryfallCard } from "@/lib/scryfall/types";
import {
  buildScryfallNameIndex,
  getUnmatchedImportedNames,
  normalizeImportedName,
} from "@/lib/scryfall/name-index";

export interface ImportPreview {
  readonly name: string;
  readonly source: UrlImportResult["source"];
  readonly commanderNames: readonly string[];
  readonly partnerNames: readonly string[];
  /** The copies the import adds, by zone: a card not found adds none. */
  readonly zoneCounts: Readonly<Record<"main" | "sideboard" | "maybeboard", number>>;
  /** The sum of {@link zoneCounts}. */
  readonly totalQuantity: number;
  readonly duplicateNames: readonly string[];
  readonly ignoredNames: readonly string[];
  /** The cards whose site tags the deck will not keep, in the list's order. */
  readonly taggedLines: readonly TaggedLine[];
}

export function getDuplicateImportedNames(
  cards: readonly { readonly name: string }[],
  foundByName: ReadonlyMap<string, ScryfallCard>
): string[] {
  const entryCounts = new Map<string, { name: string; count: number }>();
  for (const card of cards) {
    const key = normalizeImportedName(card.name);
    const duplicateKey = normalizeImportedName(foundByName.get(key)?.name ?? card.name);
    const previous = entryCounts.get(duplicateKey);
    entryCounts.set(duplicateKey, {
      name: previous?.name ?? card.name,
      count: (previous?.count ?? 0) + 1,
    });
  }
  return [...entryCounts.values()]
    .filter(({ count }) => count > 1)
    .map(({ name }) => name);
}

/**
 * Build a confirmation summary without modifying the active deck.
 *
 * @param result - normalized cards returned by an external importer
 * @param foundCards - cards resolved by Scryfall before confirmation
 * @returns deterministic import preview data for the confirmation step
 */
export function buildImportPreview(
  result: UrlImportResult,
  foundCards: readonly ScryfallCard[]
): ImportPreview {
  const foundByName = buildScryfallNameIndex(foundCards);
  const ignoredNames = new Map<string, string>();
  for (const name of result.ignored) {
    const key = normalizeImportedName(name);
    if (!ignoredNames.has(key)) ignoredNames.set(key, name);
  }
  const commanderNames: string[] = [];
  const partnerNames: string[] = [];

  for (const card of result.cards) {
    const key = normalizeImportedName(card.name);
    if (!foundByName.has(key) && !ignoredNames.has(key)) ignoredNames.set(key, card.name);
    if (card.isCommander) commanderNames.push(card.name);
    if (card.isPartner) partnerNames.push(card.name);
  }

  const zoneCounts = foundCopiesByZone(result, {
    missingNames: getUnmatchedImportedNames(
      result.cards.map((card) => card.name),
      foundByName
    ),
  });
  return {
    name: result.name,
    source: result.source,
    commanderNames,
    partnerNames,
    zoneCounts,
    totalQuantity:
      zoneCounts.main + zoneCounts.sideboard + zoneCounts.maybeboard,
    duplicateNames: getDuplicateImportedNames(result.cards, foundByName),
    ignoredNames: [...ignoredNames.values()],
    taggedLines: result.cards.flatMap(({ name, tags = [] }) =>
      tags.length > 0 ? [{ name, tags }] : []
    ),
  };
}
