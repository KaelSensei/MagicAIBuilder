import type { ScryfallCard } from "@/lib/scryfall/types";

function canonicalApostrophes(name: string): string {
  return name.replaceAll(/[‘’]/g, "'");
}

function normalizeNameKey(name: string): string {
  return canonicalApostrophes(name)
    .trim()
    .toLowerCase()
    .replaceAll(/\s+/g, " ");
}

function firstFaceName(name: string): string | null {
  const idx = name.indexOf(" // ");
  if (idx < 0) return null;
  const front = name.slice(0, idx).trim();
  return front || null;
}

/**
 * Scryfall `POST /cards/collection` with `{ name }` does **not** resolve full
 * double-faced names (`A // B`). It expects the **front-face** name only.
 * Deck sources (e.g. Moxfield) often export the full two-face string.
 *
 * @param decklistName Name as it appears on imported decklists
 * @returns Value to use for the collection API `name` identifier
 */
export function scryfallCollectionLookupName(decklistName: string): string {
  const t = canonicalApostrophes(decklistName.trim());
  const spacedIdx = t.indexOf(" // ");
  if (spacedIdx >= 0) {
    const front = t.slice(0, spacedIdx).trimEnd();
    return front.length > 0 ? front : t;
  }
  const tightIdx = t.indexOf("//");
  if (tightIdx >= 0) {
    const front = t.slice(0, tightIdx).trimEnd();
    return front.length > 0 ? front : t;
  }
  return t;
}

/**
 * The part before a bare slash, for a lookup name that has no `//` left
 * (`Fire` for `Fire/Ice`), or null when there is none.
 */
function partBeforeSlash(lookupName: string): string | null {
  const [front, ...rest] = lookupName.split("/");
  if (rest.length === 0) return null;
  return front || null;
}

/**
 * Every name to ask Scryfall's collection endpoint for one decklist name.
 *
 * Magic Online writes a split card's halves joined by a bare slash
 * (`Fire/Ice`, I-50 requirement 3.4), in its `.dek` files and its text
 * lists. Scryfall finds neither that spelling nor `Fire // Ice`, only the
 * first half (recorded 2026-12-04 in `fixtures/layout-collection-v1.ts`).
 * Some cards hold a slash in their own name (`Summon: Choco/Mog`, FIN 35,
 * https://scryfall.com/card/fin/35, read 2026-12-04), so a name with a bare
 * slash is asked for as written first, then by the part before its slash;
 * `buildScryfallNameIndex` keeps the exact name's card when both are found.
 * The conversion lives here, in the shared lookup, and not in the `.dek`
 * reader: turning `A/B` into `A // B` there would turn `Summon: Choco/Mog`
 * into `Summon: Choco // Mog`, which `scryfallCollectionLookupName` cuts at
 * ` // ` to `Summon: Choco`, a name Scryfall does not find, so the card
 * would be lost.
 *
 * @param decklistName - the name as the decklist wrote it
 * @returns one name, or two for a name with a bare slash: as written, then
 *   the part before the slash
 */
export function scryfallCollectionLookupNames(
  decklistName: string
): readonly string[] {
  const lookupName = scryfallCollectionLookupName(decklistName);
  const front = partBeforeSlash(lookupName);
  return front === null ? [lookupName] : [lookupName, front];
}

/**
 * Build a lookup map for resolving imported names to Scryfall cards.
 *
 * Scryfall uses full names for multi-part cards (e.g. "A // B"). Many deck
 * sources export only the front face ("A"), and Magic Online joins the parts
 * with a bare slash ("A/B", I-50 requirement 3.4). This index maps all three.
 * The slash spelling only fills a key no card's own name or front face took,
 * so a card whose name holds a slash (`Summon: Choco/Mog`) keeps its match.
 *
 * @param cards Scryfall cards returned from collection/search APIs
 * @returns Map of normalized name keys to card objects
 */
export function buildScryfallNameIndex(
  cards: readonly ScryfallCard[]
): ReadonlyMap<string, ScryfallCard> {
  const index = new Map<string, ScryfallCard>();

  for (const card of cards) {
    index.set(normalizeNameKey(card.name), card);

    const frontFromFull = firstFaceName(card.name);
    if (frontFromFull) index.set(normalizeNameKey(frontFromFull), card);

    const face0 = card.card_faces?.[0]?.name;
    if (face0?.trim()) index.set(normalizeNameKey(face0), card);
  }

  for (const card of cards) {
    const slashKey = normalizeNameKey(card.name.split(" // ").join("/"));
    if (!index.has(slashKey)) index.set(slashKey, card);
  }

  return index;
}

/**
 * Normalize an imported card name to the lookup key used by `buildScryfallNameIndex`.
 *
 * @param importedName Raw card name from import sources
 * @returns Normalized key used for matching
 */
export function normalizeImportedName(importedName: string): string {
  return normalizeNameKey(importedName);
}

/** Return distinct imported names that could not be resolved to a card. */
export function getUnmatchedImportedNames(
  names: readonly string[],
  index: ReadonlyMap<string, ScryfallCard>
): string[] {
  const missing = new Map<string, string>();
  for (const name of names) {
    const key = normalizeImportedName(name);
    if (!index.has(key) && !missing.has(key)) missing.set(key, name.trim());
  }
  return Array.from(missing.values());
}
