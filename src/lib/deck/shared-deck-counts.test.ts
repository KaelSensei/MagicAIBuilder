/**
 * Parity tests of the shared deck's counts: what `computeDeckStats` counts for the deck in the
 * builder, read from the share link's rows.
 */
import { describe, expect, it } from "vitest";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import {
  RULE_DIVERGENCE_DECK,
  sharedDeckOf,
} from "./fixtures/rule-divergence-deck";
import { sharedDeckCounts } from "./shared-deck-counts";
import { computeDeckStats } from "./stats";
import type { Deck } from "./types";

/** Two commanders, a companion, and rows in every zone, so each rule on what is played shows. */
const EVERY_ZONE_DECK: Deck = aDeck({
  commander: aDeckCard({
    id: "tymna",
    name: "Tymna the Weaver",
    manaCost: "{1}{W}{B}",
    category: "commander",
  }),
  partner: aDeckCard({
    id: "kraum",
    name: "Kraum, Ludevic's Opus",
    manaCost: "{3}{U}{R}",
    category: "commander",
  }),
  companion: aDeckCard({
    id: "lurrus",
    name: "Lurrus of the Dream-Den",
    manaCost: "{1}{W/B}{W/B}",
    category: "companion",
  }),
  cards: [
    aDeckCard({
      id: "plains",
      name: "Plains",
      typeLine: "Basic Land — Plains",
      manaCost: "",
      colorIdentity: ["W"],
      category: "land",
      quantity: 30,
    }),
    aDeckCard({
      id: "wrath",
      name: "Wrath of God",
      typeLine: "Sorcery",
      manaCost: "{2}{W}{W}",
      category: "boardWipe",
    }),
    aDeckCard({
      id: "negate",
      name: "Negate",
      typeLine: "Instant",
      manaCost: "{1}{U}",
      category: "removal",
      zone: "sideboard",
      quantity: 2,
    }),
    aDeckCard({
      id: "island",
      name: "Island",
      typeLine: "Basic Land — Island",
      manaCost: "",
      colorIdentity: ["U"],
      category: "land",
      zone: "maybeboard",
      quantity: 5,
    }),
  ],
});

describe("sharedDeckCounts", () => {
  it.each([
    ["the divergence deck", RULE_DIVERGENCE_DECK],
    ["a deck with two commanders and rows in every zone", EVERY_ZONE_DECK],
    ["an empty deck", aDeck()],
  ])("counts %s as the builder's statistics do (B2-41)", (_name, deck) => {
    const counts = sharedDeckCounts(sharedDeckOf(deck).cards);

    expect(computeDeckStats(deck)).toMatchObject(counts);
  });

  it("counts the commander and the partner, and leaves the companion, the sideboard and Considering out (CR 903.5a, CR 702.139a, CR 100.4)", () => {
    expect(sharedDeckCounts(sharedDeckOf(EVERY_ZONE_DECK).cards)).toEqual({
      totalCards: 33,
      lands: 30,
      creatures: 0,
      ramp: 0,
      draw: 0,
      removal: 0,
      boardWipes: 1,
      gameChangersCount: 0,
      colorDistribution: { W: 3, B: 1, U: 1, R: 1 },
    });
  });
});
