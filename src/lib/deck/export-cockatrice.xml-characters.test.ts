/**
 * The Cockatrice `.cod` export stays a file Cockatrice can read when the
 * deck's own text holds a character XML 1.0 does not allow (I-50 requirement
 * 1.5). Deck names and descriptions are player text, and a pasted name or
 * description can carry a control character. Sociable: run through
 * `exportDeck`, the export entry point the dialog calls, and read back with
 * the browser's XML parser.
 */
import { describe, expect, it } from "vitest";
import {
  exportDeck,
  exportDeckWithOptions,
  NO_EXPORT_CONTEXT,
  NO_EXPORT_OPTIONS,
} from "@/lib/deck/export";
import { aDeck } from "@/test/builders/deck";

/** The `.cod` text read as XML; a `parsererror` element when it is not well formed. */
function parsedCod(content: string): Document {
  return new DOMParser().parseFromString(content, "application/xml");
}

describe("Cockatrice export of text XML does not allow", () => {
  it("leaves a control character out of the deck name, so the file still reads as XML", () => {
    const deck = aDeck({ name: "Bell\u0007 Tower" });

    const document = parsedCod(
      exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content
    );

    expect(document.querySelector("parsererror")).toBeNull();
    expect(document.querySelector("deckname")?.textContent).toBe("Bell Tower");
  });

  it("leaves control characters out of an included description and keeps its tabs and line breaks", () => {
    const deck = aDeck({
      name: "Described",
      description: "Ramp:\tturns 1\u000B to 3\nWin\u000C late.",
    });

    const document = parsedCod(
      exportDeckWithOptions(deck, "cockatrice", {
        context: NO_EXPORT_CONTEXT,
        options: { ...NO_EXPORT_OPTIONS, includeDescription: true },
      }).content
    );

    expect(document.querySelector("parsererror")).toBeNull();
    expect(document.querySelector("comments")?.textContent).toBe(
      "Ramp:\tturns 1 to 3\nWin late."
    );
  });

  it("leaves out U+FFFF, which is not an XML character either", () => {
    const deck = aDeck({ name: "Edge\uFFFF Case" });

    const document = parsedCod(
      exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content
    );

    expect(document.querySelector("parsererror")).toBeNull();
    expect(document.querySelector("deckname")?.textContent).toBe("Edge Case");
  });

  it("keeps an emoji in the deck name whole", () => {
    const deck = aDeck({ name: "\u{1F409} Dragons" });

    const document = parsedCod(
      exportDeck(deck, "cockatrice", NO_EXPORT_CONTEXT).content
    );

    expect(document.querySelector("parsererror")).toBeNull();
    expect(document.querySelector("deckname")?.textContent).toBe(
      "\u{1F409} Dragons"
    );
  });
});
