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
 * A character XML reserves, or one outside XML 1.0's `Char` production
 * (`#x9 | #xA | #xD | [#x20-#xD7FF] | [#xE000-#xFFFD] | [#x10000-#x10FFFF]`,
 * section 2.2). The `u` flag reads a surrogate pair as one character, so an
 * emoji is kept whole and only a lone surrogate falls outside.
 */
const XML_ESCAPED_OR_LEFT_OUT =
  /[&<>"]|[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu;

/**
 * `value` with `&`, `<`, `>` and `"` written as entities, so it is safe in a
 * double-quoted attribute value and in element text alike (XML 1.0, sections
 * 2.4 and 3.1, https://www.w3.org/TR/xml/, read 2026-12-06), and with every
 * character outside XML 1.0's `Char` production left out: the control
 * characters other than tab, line feed and carriage return, a lone surrogate,
 * U+FFFE and U+FFFF. XML 1.0 allows none of them in a document, not even as a
 * character reference (section 2.2 and "WFC: Legal Character" in 4.1, read
 * 2026-12-07), and Cockatrice's reader then refuses the whole file. A pasted
 * deck name or description can hold one.
 *
 * @param value - the text to write, as stored
 * @returns the escaped text
 */
export function escapeXmlAttribute(value: string): string {
  return value.replaceAll(XML_ESCAPED_OR_LEFT_OUT, (character) => {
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
        // A character XML does not allow: no entity can write it.
        return "";
    }
  });
}
