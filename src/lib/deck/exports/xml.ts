/**
 * XML escaping shared by the export targets that write XML: Magic Online's
 * `.dek` and Cockatrice's `.cod` (I-50 requirement 1.5).
 *
 * Deck interchange. Deck and card names are player or Scryfall text, and a
 * name such as `Minsc & Boo` or `Kongming, "Sleeping Dragon"` would otherwise
 * break the file. Not responsible for: building the elements, which each
 * exporter does itself.
 *
 * @module deck/exports/xml
 */

/**
 * `value` with `&`, `<`, `>` and `"` written as entities, so it is safe in a
 * double-quoted attribute value and in element text alike (XML 1.0, sections
 * 2.4 and 3.1, https://www.w3.org/TR/xml/, read 2026-12-06).
 *
 * @param value - the text to write, as stored
 * @returns the escaped text
 */
export function escapeXmlAttribute(value: string): string {
  return value.replaceAll(/[&<>"]/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      default:
        return character;
    }
  });
}
