import { describe, expect, it } from "vitest";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";
import { candidateRefusal, isLegalCandidate } from "./legal-candidate";
import type { Deck } from "./types";

/** A card Commander allows, colourless unless the test says otherwise. */
function aCandidate(overrides: Partial<ScryfallCard> = {}): ScryfallCard {
  return aScryfallCard({
    name: "Mind Stone",
    type_line: "Artifact",
    oracle_text: "{T}: Add {C}.",
    cmc: 2,
    legalities: { commander: "legal" },
    game_changer: false,
    ...overrides,
  });
}

const TALRAND = aDeckCard({
  id: "talrand",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
  colorIdentity: ["U"],
  cmc: 4,
});

function aTalrandDeck(overrides: Partial<Deck> = {}): Deck {
  return aDeck({ commander: TALRAND, ...overrides });
}

describe("candidateRefusal (I-76 slice 3)", () => {
  it("accepts a legal card inside the commander's colours", () => {
    const card = aCandidate({ color_identity: ["U"] });

    expect(candidateRefusal(card, aTalrandDeck(), 2)).toBeNull();
    expect(isLegalCandidate(card, aTalrandDeck(), 2)).toBe(true);
  });

  it.each(["banned", "not_legal", undefined])(
    "refuses a card whose Commander status is %s",
    (commander) => {
      const card = aCandidate({ legalities: { commander } });

      expect(candidateRefusal(card, aTalrandDeck(), 4)).toEqual({
        rule: "notLegal",
      });
      expect(isLegalCandidate(card, aTalrandDeck(), 4)).toBe(false);
    }
  );

  it("refuses every card while the deck has no commander to take colours from", () => {
    expect(candidateRefusal(aCandidate(), aDeck(), 3)).toEqual({
      rule: "noCommander",
    });
  });

  it("refuses a colour the commander lacks (CR 903.5c)", () => {
    const card = aCandidate({ color_identity: ["U", "R"] });

    expect(candidateRefusal(card, aTalrandDeck(), 3)).toEqual({
      rule: "colorIdentity",
    });
  });

  it("accepts the colours of both commanders of a pair (CR 702.124c)", () => {
    const deck = aTalrandDeck({
      partner: aDeckCard({ id: "p", name: "Partner", colorIdentity: ["R"] }),
    });

    expect(
      candidateRefusal(aCandidate({ color_identity: ["U", "R"] }), deck, 3)
    ).toBeNull();
  });

  it.each([
    ["the main deck", { cards: [aDeckCard({ name: "Mind Stone" })] }],
    ["the partner slot", { partner: aDeckCard({ name: "Mind Stone" }) }],
    ["the companion slot", { companion: aDeckCard({ name: "Mind Stone" }) }],
  ])("refuses a second copy of a card in %s (CR 903.5b)", (_where, held) => {
    expect(candidateRefusal(aCandidate(), aTalrandDeck(held), 3)).toEqual({
      rule: "copyLimit",
      limit: 1,
    });
  });

  it("recognises a held double-faced card stored under its front name", () => {
    const deck = aTalrandDeck({
      cards: [aDeckCard({ name: "Delver of Secrets" })],
    });
    const card = aCandidate({
      name: "Delver of Secrets // Insectile Aberration",
    });

    expect(candidateRefusal(card, deck, 3)).toEqual({
      rule: "copyLimit",
      limit: 1,
    });
  });

  it("accepts a card that is only in Considering", () => {
    const deck = aTalrandDeck({
      cards: [aDeckCard({ name: "Mind Stone", zone: "maybeboard" })],
    });

    expect(candidateRefusal(aCandidate(), deck, 3)).toBeNull();
  });

  it("refuses a card the sideboard holds, as the save does (CR 100.4a)", () => {
    const deck = aTalrandDeck({
      cards: [aDeckCard({ name: "Mind Stone", zone: "sideboard" })],
    });

    expect(candidateRefusal(aCandidate(), deck, 3)).toEqual({
      rule: "copyLimit",
      limit: 1,
    });
  });

  it("accepts another basic land beside thirty of them", () => {
    const deck = aTalrandDeck({
      cards: [
        aDeckCard({
          name: "Island",
          typeLine: "Basic Land — Island",
          quantity: 30,
        }),
      ],
    });
    const island = aCandidate({
      name: "Island",
      type_line: "Basic Land — Island",
      oracle_text: "({T}: Add {U}.)",
      color_identity: ["U"],
    });

    expect(candidateRefusal(island, deck, 3)).toBeNull();
  });

  it("stops at the number a card's own text allows", () => {
    const nazgul = aCandidate({ name: "Nazgûl", type_line: "Creature" });
    const holding = (quantity: number) =>
      aTalrandDeck({ cards: [aDeckCard({ name: "Nazgûl", quantity })] });

    expect(candidateRefusal(nazgul, holding(8), 3)).toBeNull();
    expect(candidateRefusal(nazgul, holding(9), 3)).toEqual({
      rule: "copyLimit",
      limit: 9,
    });
  });

  describe("Game Changers", () => {
    const rift = aCandidate({
      name: "Cyclonic Rift",
      color_identity: ["U"],
      game_changer: true,
    });
    const gameChangers = (count: number) =>
      Array.from({ length: count }, (_, i) =>
        aDeckCard({ id: `gc-${i}`, name: `Changer ${i}`, isGameChanger: true })
      );

    it.each([1, 2] as const)("refuses one at Bracket %i", (bracket) => {
      expect(candidateRefusal(rift, aTalrandDeck(), bracket)).toEqual({
        rule: "gameChangerLimit",
        limit: 0,
      });
    });

    it("accepts the third at Bracket 3 and refuses the fourth", () => {
      expect(
        candidateRefusal(rift, aTalrandDeck({ cards: gameChangers(2) }), 3)
      ).toBeNull();
      expect(
        candidateRefusal(rift, aTalrandDeck({ cards: gameChangers(3) }), 3)
      ).toEqual({ rule: "gameChangerLimit", limit: 3 });
    });

    it("counts a commander that is one itself", () => {
      const deck = aDeck({
        commander: { ...TALRAND, isGameChanger: true },
        cards: gameChangers(2),
      });

      expect(candidateRefusal(rift, deck, 3)).toEqual({
        rule: "gameChangerLimit",
        limit: 3,
      });
    });

    it("refuses the seventh at Bracket 4", () => {
      expect(
        candidateRefusal(rift, aTalrandDeck({ cards: gameChangers(6) }), 4)
      ).toEqual({ rule: "gameChangerLimit", limit: 6 });
    });

    it("refuses permanent fast mana at Bracket 3 and a fourth at Bracket 4", () => {
      const vault = aCandidate({ name: "Mana Vault", game_changer: true });
      const threeHeld = aTalrandDeck({
        cards: ["Ancient Tomb", "Chrome Mox", "Mox Opal"].map((name) =>
          aDeckCard({ id: name, name, isGameChanger: true })
        ),
      });

      expect(candidateRefusal(vault, aTalrandDeck(), 3)).toEqual({
        rule: "permanentFastManaLimit",
        limit: 0,
      });
      expect(candidateRefusal(vault, threeHeld, 4)).toEqual({
        rule: "permanentFastManaLimit",
        limit: 3,
      });
      expect(candidateRefusal(vault, threeHeld, 5)).toBeNull();
    });

    it.each([5] as const)("sets no limit at Bracket %i", (bracket) => {
      expect(
        candidateRefusal(
          rift,
          aTalrandDeck({ cards: gameChangers(9) }),
          bracket
        )
      ).toBeNull();
    });

    it("still proposes other cards to a deck already over the limit", () => {
      expect(
        candidateRefusal(
          aCandidate(),
          aTalrandDeck({ cards: gameChangers(5) }),
          3
        )
      ).toBeNull();
    });
  });

  describe("conservative classes below Bracket 4", () => {
    const timeWarp = aCandidate({
      name: "Time Warp",
      color_identity: ["U"],
      oracle_text: "Target player takes an extra turn after this one.",
    });
    const sunder = aCandidate({
      name: "Sunder",
      color_identity: ["U"],
      oracle_text: "Return all lands to their owners' hands.",
    });

    it.each([1, 2, 3] as const)("refuses both at Bracket %i", (bracket) => {
      expect(candidateRefusal(timeWarp, aTalrandDeck(), bracket)).toEqual({
        rule: "extraTurns",
      });
      expect(candidateRefusal(sunder, aTalrandDeck(), bracket)).toEqual({
        rule: "massLandDenial",
      });
    });

    it("takes the extra turn at Bracket 4, still without the land denial", () => {
      expect(candidateRefusal(timeWarp, aTalrandDeck(), 4)).toBeNull();
      expect(candidateRefusal(sunder, aTalrandDeck(), 4)).toEqual({
        rule: "massLandDenial",
      });
    });

    it("accepts both at Bracket 5", () => {
      expect(candidateRefusal(timeWarp, aTalrandDeck(), 5)).toBeNull();
      expect(candidateRefusal(sunder, aTalrandDeck(), 5)).toBeNull();
    });

    it("reads both faces of a card whose text sits on its faces", () => {
      const card = aCandidate({
        name: "Front // Back",
        oracle_text: undefined,
        card_faces: [
          { name: "Front", oracle_text: "Draw a card." },
          { name: "Back", oracle_text: "Take an extra turn after this one." },
        ],
      });

      expect(candidateRefusal(card, aTalrandDeck(), 3)).toEqual({
        rule: "extraTurns",
      });
    });
  });

  describe("with a companion", () => {
    const deck = aTalrandDeck({
      companion: aDeckCard({ name: "Gyruda, Doom of Depths" }),
    });

    it("refuses a card that breaks the companion's condition (CR 702.139a)", () => {
      expect(candidateRefusal(aCandidate({ cmc: 3 }), deck, 3)).toEqual({
        rule: "companion",
      });
    });

    it("accepts a card that keeps it, whatever the deck already holds", () => {
      const alreadyBroken = {
        ...deck,
        cards: [aDeckCard({ name: "Odd", typeLine: "Artifact", cmc: 1 })],
      };

      expect(
        candidateRefusal(aCandidate({ cmc: 2 }), alreadyBroken, 3)
      ).toBeNull();
    });

    it("reads the mana cost for Jegantha, from the front of a double-faced card too", () => {
      const besideJegantha = aTalrandDeck({
        companion: aDeckCard({ name: "Jegantha, the Wellspring" }),
      });
      const repeated = aCandidate({
        name: "Sea Gate Restoration // Sea Gate, Reborn",
        layout: "modal_dfc",
        type_line: "Sorcery // Land",
        card_faces: [
          {
            name: "Sea Gate Restoration",
            mana_cost: "{4}{U}{U}{U}",
            type_line: "Sorcery",
          },
          { name: "Sea Gate, Reborn", mana_cost: "", type_line: "Land" },
        ],
      });

      expect(candidateRefusal(repeated, besideJegantha, 3)).toEqual({
        rule: "companion",
      });
      expect(
        candidateRefusal(aCandidate({ mana_cost: "{2}" }), besideJegantha, 3)
      ).toBeNull();
    });

    // CR 702.73a: a changeling is a Cat, an Elemental, a Nightmare, a Dinosaur and a Beast.
    it("reads the Oracle text for Kaheera", () => {
      const besideKaheera = aTalrandDeck({
        companion: aDeckCard({ name: "Kaheera, the Orphanguard" }),
      });
      const shapeshifter = { type_line: "Creature — Shapeshifter" };

      expect(
        candidateRefusal(
          aCandidate({ ...shapeshifter, oracle_text: "Changeling" }),
          besideKaheera,
          3
        )
      ).toBeNull();
      expect(
        candidateRefusal(
          aCandidate({ ...shapeshifter, oracle_text: "Flying" }),
          besideKaheera,
          3
        )
      ).toEqual({ rule: "companion" });
    });

    // Their rules are about the whole deck, so no single card breaks them.
    it.each(["Yorion, Sky Nomad", "Umori, the Collector"])(
      "refuses no card for %s",
      (name) => {
        expect(
          candidateRefusal(
            aCandidate(),
            aTalrandDeck({ companion: aDeckCard({ name }) }),
            3
          )
        ).toBeNull();
      }
    );
  });
});
