/**
 * What changed in a deck since the list last goldfished (I-82): the pure
 * comparison behind the History panel's section.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { changesSincePlaytest } from "./playtest-changes";
import type { PlayedSnapshotCard } from "./snapshot-played-cards";

/** @returns a card of the played list, one copy unless told otherwise */
function played(name: string, quantity = 1): PlayedSnapshotCard {
  return { name, quantity, colorIdentity: [] };
}

const ATRAXA = aDeckCard({ id: "atraxa", name: "Atraxa, Praetors' Voice" });
const SOL_RING = aDeckCard({ id: "sol-ring", name: "Sol Ring" });
const FORESTS = aDeckCard({ id: "forest", name: "Forest", quantity: 12 });

describe("changesSincePlaytest", () => {
  it("lists the card gained, the card lost and the quantity changed, and no other card", () => {
    const deck = aDeck({
      commander: ATRAXA,
      cards: [
        SOL_RING,
        FORESTS,
        aDeckCard({ id: "study", name: "Rhystic Study" }),
      ],
    });

    const changes = changesSincePlaytest(
      [
        played(ATRAXA.name),
        played("Sol Ring"),
        played("Forest", 10),
        played("Divination", 2),
      ],
      deck
    );

    expect(changes.added).toEqual([
      expect.objectContaining({ name: "Rhystic Study", quantity: 1 }),
    ]);
    expect(changes.cut).toEqual([
      expect.objectContaining({ name: "Divination", quantity: 2 }),
    ]);
    expect(changes.quantityChanged).toEqual([
      expect.objectContaining({
        name: "Forest",
        leftQuantity: 10,
        rightQuantity: 12,
      }),
    ]);
  });

  // AC-82-03. CR 100.4: a sideboard is outside the deck; CR 702.139a: so is a
  // companion. Considering is a shortlist, not a zone of the game.
  it("does not read the sideboard, Considering or the companion as added", () => {
    const deck = aDeck({
      commander: ATRAXA,
      companion: aDeckCard({ id: "lurrus", name: "Lurrus of the Dream-Den" }),
      cards: [
        aDeckCard({ id: "side", name: "Pyroblast", zone: "sideboard" }),
        aDeckCard({ id: "maybe", name: "Mana Drain", zone: "maybeboard" }),
      ],
    });

    expect(changesSincePlaytest([played(ATRAXA.name)], deck)).toEqual({
      added: [],
      cut: [],
      quantityChanged: [],
    });
  });

  it("reads a card moved out of the main deck as cut", () => {
    const deck = aDeck({ cards: [{ ...SOL_RING, zone: "sideboard" }] });

    expect(
      changesSincePlaytest([played("Sol Ring")], deck).cut.map(
        (card) => card.name
      )
    ).toEqual(["Sol Ring"]);
  });

  it("reads another commander and partner as the old ones cut and the new ones added", () => {
    const deck = aDeck({
      commander: aDeckCard({ id: "tymna", name: "Tymna the Weaver" }),
      partner: aDeckCard({ id: "thrasios", name: "Thrasios, Triton Hero" }),
      cards: [],
    });

    const changes = changesSincePlaytest([played(ATRAXA.name)], deck);

    expect(changes.cut.map((card) => card.name)).toEqual([ATRAXA.name]);
    expect(changes.added.map((card) => card.name)).toEqual([
      "Thrasios, Triton Hero",
      "Tymna the Weaver",
    ]);
  });
});
