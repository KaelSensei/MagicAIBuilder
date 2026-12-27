/**
 * Reads a theme that arrives as untrusted JSON: the `Deck.theme` column, the
 * guest deck of this browser, the body of `PUT /api/decks/[id]/theme`.
 *
 * Deck analysis, I-102 slice 2 (`docs/product/specs/i102-a-theme-you-can-measure.md`,
 * Data model). One reader for the server and the browser, so what the route
 * accepts is what the panel can show. It never throws: a theme an older or a
 * newer version wrote reads as `unreadable`, whole. Dropping only the handle
 * it does not know would show a count for a theme the player did not name.
 * Not responsible for: matching (`theme-match.ts`) or writing
 * (`deck-repository.ts`). No Zod here: the builder loads this module.
 *
 * @module deck/stored-theme
 */
import { isRecord } from "@/lib/guards";
import type { DeckTheme, ThemeHandle } from "./theme-match";

/** A theme holds one to three handles (I-102 2.1). */
export const MAX_HANDLES = 3;

/** The longest handle value the data model allows (I-102, `ThemeHandle.value`). */
export const MAX_HANDLE_LENGTH = 40;

/** What a deck's stored theme turned out to be. */
export type StoredTheme =
  | { readonly kind: "none" }
  | { readonly kind: "theme"; readonly theme: DeckTheme }
  /** Something is stored, and this version cannot read it. */
  | { readonly kind: "unreadable" };

/**
 * Characters no player types in a handle and PostgreSQL refuses in `jsonb`:
 * control characters (U+0000 among them) and half of a surrogate pair.
 */
const UNSTORABLE = /[\p{Cc}\p{Cs}]/u;

/** The handle's value without the spaces around it, or `null` when no handle can hold it. */
function readValue(raw: unknown, longest: number): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  const fits = value.length > 0 && value.length <= longest;
  return fits && !UNSTORABLE.test(value) ? value : null;
}

/**
 * Reads one handle.
 *
 * @param raw - a handle as JSON, or a row of the editor
 * @returns the handle with its value trimmed and no other key, or `null` for a
 *   kind this version does not match, or a value that is blank or too long
 */
export function readHandle(raw: unknown): ThemeHandle | null {
  if (!isRecord(raw)) return null;
  switch (raw.kind) {
    case "firstLetter": {
      const value = readValue(raw.value, 1);
      const ignoreLeadingThe = raw.ignoreLeadingThe === true;
      return value ? { kind: raw.kind, value, ignoreLeadingThe } : null;
    }
    case "creatureType":
    case "nameWord":
    case "textWord":
    case "cardType": {
      const value = readValue(raw.value, MAX_HANDLE_LENGTH);
      return value ? { kind: raw.kind, value } : null;
    }
    default:
      return null;
  }
}

/**
 * The one-to-three tuple `DeckTheme` requires.
 *
 * @param handles - the handles in the owner's order
 * @returns the tuple, or `null` for no handle or more than three
 */
export function handleTuple(
  handles: readonly ThemeHandle[]
): DeckTheme["handles"] | null {
  const [first, second, third] = handles;
  if (!first || handles.length > MAX_HANDLES) return null;
  if (!second) return [first];
  return third ? [first, second, third] : [first, second];
}

/**
 * Reads a theme.
 *
 * @param raw - the stored or received JSON; `null` and `undefined` are a deck
 *   without a theme
 * @returns the theme with only the keys this version knows, `none`, or
 *   `unreadable`
 */
export function readStoredTheme(raw: unknown): StoredTheme {
  if (raw === null || raw === undefined) return { kind: "none" };
  if (!isRecord(raw) || !Array.isArray(raw.handles)) {
    return { kind: "unreadable" };
  }
  const read = raw.handles.map(readHandle).filter((handle) => handle !== null);
  const handles = read.length === raw.handles.length ? handleTuple(read) : null;
  if (!handles || (raw.match !== "any" && raw.match !== "all")) {
    return { kind: "unreadable" };
  }
  const countBasics = raw.countBasics === true;
  return { kind: "theme", theme: { handles, match: raw.match, countBasics } };
}
