/**
 * The commanders the library's filter offers, and which decks each one keeps
 * (I-01, the library filter line of
 * `docs/product/specs/i01-deck-editor-workflow.md`).
 *
 * Deck-building context, pure and browser-safe. A commander is its English
 * name, compared whole: the same card in two printings is one commander, and
 * "Krenko, Mob Boss" is never "Krenko, Tin Street Kingpin".
 * Not responsible for: the other traits (`deck-trait-filter.ts`), or the
 * search by a part of a name (`deck-listing.ts`).
 *
 * @module deck/library-commanders
 */
import type { Deck } from "@/lib/deck/types";
import { stripDiacritics } from "@/lib/text/transliterate";

/**
 * One choice of the filter: a commander's name, or `null` for the decks that
 * have none (a constructed deck, or a Commander deck not led yet).
 */
export type CommanderChoice = string | null;

/** A commander of the library and how many of the player's decks it leads. */
export interface LibraryCommander {
  readonly commander: CommanderChoice;
  readonly deckCount: number;
}

type CommandZone = Pick<Deck, "commander" | "partner">;

/**
 * The deck's choices: one per commander, both cards of a pair being
 * commanders of the deck (CR 702.124c), or `null` alone without any.
 */
function commandersOf({
  commander,
  partner,
}: CommandZone): readonly CommanderChoice[] {
  const names = [commander, partner].flatMap((card) => card?.name ?? []);
  return names.length === 0 ? [null] : names;
}

/** The decks without a commander first, then the names in order. */
function byName(a: LibraryCommander, b: LibraryCommander): number {
  if (a.commander === null) return -1;
  if (b.commander === null) return 1;
  return a.commander.localeCompare(b.commander);
}

/**
 * The commanders to offer, each once with its number of decks.
 *
 * @param decks - the player's whole library
 * @param chosen - the choices in use. One that no deck has any more (its last
 *   deck was deleted) stays offered, with 0 decks, so it can be taken off.
 * @returns the choices, the decks without a commander first, then by name
 */
export function libraryCommanders(
  decks: readonly CommandZone[],
  chosen: readonly CommanderChoice[]
): readonly LibraryCommander[] {
  const counts = new Map(chosen.map((commander) => [commander, 0]));
  for (const commander of decks.flatMap(commandersOf)) {
    counts.set(commander, (counts.get(commander) ?? 0) + 1);
  }
  return Array.from(counts, ([commander, deckCount]) => ({
    commander,
    deckCount,
  })).sort(byName);
}

/** A name as it is searched: without case, accents or outer spaces. */
function searchable(name: string): string {
  return stripDiacritics(name).trim().toLowerCase();
}

/**
 * The commanders left on screen while the player types a name. The decks
 * without a commander and the choices in use always stay.
 *
 * @param offered - what {@link libraryCommanders} lists
 * @param typed - the text typed, a part of a name
 * @param chosen - the choices in use
 */
export function narrowCommanders(
  offered: readonly LibraryCommander[],
  typed: string,
  chosen: readonly CommanderChoice[]
): readonly LibraryCommander[] {
  const needle = searchable(typed);
  return offered.filter(
    ({ commander }) =>
      commander === null ||
      chosen.includes(commander) ||
      searchable(commander).includes(needle)
  );
}

/**
 * Whether any of the deck's commanders is chosen; any deck passes when none is.
 *
 * @param deck - a deck of the library
 * @param chosen - the choices in use
 */
export function isLedByAny(
  deck: CommandZone,
  chosen: readonly CommanderChoice[]
): boolean {
  if (chosen.length === 0) return true;
  return commandersOf(deck).some((commander) => chosen.includes(commander));
}

/**
 * The choices after a press on one of them.
 *
 * @param chosen - the choices before the press
 * @param pressed - the choice pressed: added, or taken out when it was in use
 */
export function withCommanderToggled(
  chosen: readonly CommanderChoice[],
  pressed: CommanderChoice
): readonly CommanderChoice[] {
  return chosen.includes(pressed)
    ? chosen.filter((commander) => commander !== pressed)
    : [...chosen, pressed];
}
