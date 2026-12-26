/** Which cards of the deck an import's commander, partner and companion put out. */
import { describe, expect, it } from "vitest";
import type { CommandZoneSlot } from "@/lib/deck/import";
import { seatsReplaced } from "@/lib/deck/import-replaced-seats";
import type { Deck } from "@/lib/deck/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";

const LEGEND = "Legendary Creature — Human";
/** Oracle text of the cards that can share the command zone (CR 702.124h). */
const PARTNER = "Partner";

function held(name: string, oracleText = "") {
  return aDeckCard({ id: name, name, oracleText, typeLine: LEGEND });
}

function seated(slot: CommandZoneSlot, name: string, oracle_text = "") {
  const card = aScryfallCard({
    id: `list-${name}`,
    name,
    oracle_text,
    type_line: LEGEND,
  });
  return { slot, card };
}

const PARTNERS: Partial<Deck> = {
  commander: held("Tymna", PARTNER),
  partner: held("Thrasios", PARTNER),
  pairingType: "partner",
};

describe("seatsReplaced", () => {
  it("names the commander another commander replaces", () => {
    const deck = aDeck({ commander: held("Talrand") });
    expect(seatsReplaced(deck, [seated("commander", "Krenko")])).toEqual([
      "Talrand",
    ]);
  });

  it("names nobody when the seat is free, the list has no commander, or it is the same card", () => {
    const deck = aDeck({ commander: held("Talrand") });
    expect(seatsReplaced(aDeck(), [seated("commander", "Krenko")])).toEqual([]);
    expect(seatsReplaced(deck, [])).toEqual([]);
    expect(seatsReplaced(deck, [seated("commander", "Talrand")])).toEqual([]);
  });

  it("names the partner too when the new commander cannot pair with it", () => {
    expect(
      seatsReplaced(aDeck(PARTNERS), [seated("commander", "Krenko")])
    ).toEqual(["Tymna", "Thrasios"]);
  });

  it("keeps the partner the new commander can pair with", () => {
    expect(
      seatsReplaced(aDeck(PARTNERS), [seated("commander", "Kraum", PARTNER)])
    ).toEqual(["Tymna"]);
  });

  it("names the partner the list's own partner replaces, beside the commander that stays", () => {
    expect(
      seatsReplaced(aDeck(PARTNERS), [
        seated("commander", "Tymna", PARTNER),
        seated("partner", "Kraum", PARTNER),
      ])
    ).toEqual(["Thrasios"]);
    expect(
      seatsReplaced(aDeck(PARTNERS), [seated("partner", "Kraum", PARTNER)])
    ).toEqual(["Thrasios"]);
  });

  it("names a partner that sits there without a commander when the list brings another", () => {
    const deck = aDeck({ partner: held("Thrasios", PARTNER) });
    expect(seatsReplaced(deck, [seated("partner", "Kraum", PARTNER)])).toEqual([
      "Thrasios",
    ]);
  });

  it("keeps the partner when the list brings the same one, or one the deck refuses", () => {
    expect(
      seatsReplaced(aDeck(PARTNERS), [seated("partner", "Thrasios", PARTNER)])
    ).toEqual([]);
    expect(
      seatsReplaced(aDeck(PARTNERS), [seated("partner", "Krenko")])
    ).toEqual([]);
  });

  it("names the companion another companion replaces, after the command zone", () => {
    const deck = aDeck({
      commander: held("Talrand"),
      companion: held("Lurrus"),
    });
    expect(
      seatsReplaced(deck, [
        seated("companion", "Jegantha"),
        seated("commander", "Krenko"),
      ])
    ).toEqual(["Talrand", "Lurrus"]);
    expect(seatsReplaced(deck, [seated("companion", "Lurrus")])).toEqual([]);
    expect(seatsReplaced(aDeck(), [seated("companion", "Lurrus")])).toEqual([]);
  });
});
