/**
 * Whether the Secret Lair and The List codes still match Scryfall's sets (I-57
 * requirement 1.5). `pnpm printing:set-codes` runs it (`scripts/printing-set-codes.ts`).
 *
 * Card catalog, pure. It only reports: a code joins a list in a reviewed pull
 * request.
 *
 * @module printing/set-code-check
 */
import { SECRET_LAIR_SET_CODES, THE_LIST_SET_CODES } from "./set-code-lists";

/** The facts of a Scryfall set the check reads. */
export interface NamedSet {
  readonly code: string;
  readonly name: string;
}

/** A list, by its constant's name, and how Scryfall names the sets that belong in it. */
const CHECKED_LISTS = [
  {
    list: "SECRET_LAIR_SET_CODES",
    codes: SECRET_LAIR_SET_CODES,
    named: /^secret lair\b/i,
  },
  {
    list: "THE_LIST_SET_CODES",
    codes: THE_LIST_SET_CODES,
    named: /^the list\b/i,
  },
] as const;

/**
 * Compares the lists with Scryfall's sets.
 *
 * @param sets - every set Scryfall lists
 * @returns one line per code to add or to look at; none when the lists match
 */
export function setCodeReport(sets: readonly NamedSet[]): readonly string[] {
  const listedByScryfall = new Set(sets.map(({ code }) => code));
  return CHECKED_LISTS.flatMap(({ list, codes, named }) => {
    const held: ReadonlySet<string> = new Set(codes);
    const missing = sets
      .filter(({ code, name }) => named.test(name) && !held.has(code))
      .map(({ code, name }) => `${list} misses "${code}" (${name})`);
    const gone = codes
      .filter((code) => !listedByScryfall.has(code))
      .map((code) => `${list} holds "${code}", which Scryfall does not list`);
    return [...missing, ...gone];
  });
}
