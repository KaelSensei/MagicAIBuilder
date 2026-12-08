/**
 * The deck name on the XMage `.dck` export's `NAME:` line (I-50 requirement
 * 3.2: "`NAME:` carries the deck name"). XMage reads the file line by line
 * and skips, without a word, a line that is neither a card line nor a known
 * key (`DckDeckImporter.readLine`), so a name that broke across two lines
 * would lose its second line, or have it read as a card. Sociable: run
 * through `exportDeck`, the export entry point the dialog calls.
 */
import { describe, expect, it } from "vitest";
import { exportDeck, NO_EXPORT_CONTEXT } from "@/lib/deck/export";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";

const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });

/** The `.dck` text XMage gets for a deck of one Sol Ring named `name`. */
function dckOf(name: string): string {
  return exportDeck(
    aDeck({ name, cards: [SOL_RING] }),
    "xmage",
    NO_EXPORT_CONTEXT
  ).content;
}

describe("XMage export: the deck name", () => {
  it("keeps a name broken by a line feed whole on its NAME: line, the break read as a space, and only card lines after it", () => {
    expect(dckOf("Atraxa\nSuperfriends")).toBe(
      ["NAME:Atraxa Superfriends", "1 [?:1] Sol Ring"].join("\n")
    );
  });

  it("reads a run of breaks, such as a Windows CR LF or a blank line, as one space, as the deck's pages show the name", () => {
    expect(dckOf("Atraxa\r\nSuper\n\nfriends")).toBe(
      ["NAME:Atraxa Super friends", "1 [?:1] Sol Ring"].join("\n")
    );
  });

  it("reads as a space the other line separators XMage's reader breaks a line at: U+2028, U+2029 and U+0085", () => {
    expect(dckOf("Atraxa\u2028Grand\u2029Super\u0085friends")).toBe(
      ["NAME:Atraxa Grand Super friends", "1 [?:1] Sol Ring"].join("\n")
    );
  });
});
