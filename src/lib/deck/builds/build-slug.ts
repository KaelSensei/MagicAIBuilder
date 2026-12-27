/**
 * The address of a build in its deck, for `?build=<slug>` (I-55 3.1).
 *
 * Deck building, pure.
 *
 * @module deck/builds/build-slug
 */
import { stripDiacritics } from "@/lib/text/transliterate";

/** The main build's own address: no named build takes it. */
const MAIN_SLUG = "main";
/** For a name without one Latin letter or digit. */
const NAMELESS_SLUG = "build";

/**
 * @param name - the build's name
 * @param taken - the addresses of the deck's other builds
 * @returns lowercase letters, digits and hyphens, with a number when the address is taken
 */
export function buildSlug(name: string, taken: Iterable<string>): string {
  const base =
    stripDiacritics(name)
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter(Boolean)
      .join("-") || NAMELESS_SLUG;
  const used = new Set([...taken, MAIN_SLUG]);
  let slug = base;
  let suffix = 2;
  while (used.has(slug)) {
    slug = `${base}-${suffix}`;
    suffix += 1;
  }
  return slug;
}
