/**
 * The format switch report as a pure policy: which of a deck's cards break the
 * copy limit and the colour identity rule of the format it would switch to.
 * The deck settings test (`DeckDetailsPanel.test.tsx`) drives the whole
 * switch; this file pins the counting rules it does not reach.
 */
import { describe, expect, it } from "vitest";
import { aDeck } from "@/test/builders/deck";
import { aDeckCard } from "@/test/builders/card";
import { formatSwitchReport, type FormatBans } from "./format-switch";

const NO_BANS: FormatBans = {
  banned: new Set(),
  notAsCommander: new Set(),
};

describe("formatSwitchReport", () => {
  // CR 100.2a: at most four copies across the deck and its sideboard.
  it("adds up the copies of a card across printings and the sideboard, and leaves the maybeboard out", () => {
    const deck = aDeck({
      format: "commander",
      cards: [
        aDeckCard({ id: "bolt-m10", name: "Lightning Bolt", quantity: 2 }),
        aDeckCard({ id: "bolt-2x2", name: "Lightning Bolt", quantity: 2 }),
        aDeckCard({
          id: "bolt-side",
          name: "Lightning Bolt",
          quantity: 1,
          zone: "sideboard",
        }),
        aDeckCard({
          id: "duress",
          name: "Duress",
          quantity: 4,
          zone: "maybeboard",
        }),
      ],
    });

    expect(formatSwitchReport(deck, "modern", NO_BANS).overCopyLimit).toEqual([
      { name: "Lightning Bolt", copies: 5, limit: 4 },
    ]);
  });

  // CR 903.5c applies to the Commander variants only.
  it("checks colour identity for Brawl and not for a constructed format", () => {
    const deck = aDeck({
      commander: aDeckCard({
        id: "krenko",
        name: "Krenko, Mob Boss",
        colorIdentity: ["R"],
      }),
      cards: [
        aDeckCard({
          id: "counterspell",
          name: "Counterspell",
          colorIdentity: ["U"],
        }),
      ],
    });

    expect(
      formatSwitchReport(deck, "brawl", NO_BANS).outsideColorIdentity
    ).toEqual(["Counterspell"]);
    expect(
      formatSwitchReport(deck, "legacy", NO_BANS).outsideColorIdentity
    ).toEqual([]);
    // The rule is the target's: the format the deck leaves does not matter.
    expect(
      formatSwitchReport({ ...deck, format: "legacy" }, "commander", NO_BANS)
        .outsideColorIdentity
    ).toEqual(["Counterspell"]);
  });

  describe("the deck's companion", () => {
    const withCompanion = (name: string) =>
      aDeck({
        format: "commander",
        commander: aDeckCard({ id: "karn", name: "Karn Liberated" }),
        companion: aDeckCard({ id: "companion", name }),
      });

    // Rule 906.13 (https://oathbreakermtg.org/rules/, read 2026-12-23).
    it("stops working in Oathbreaker", () => {
      expect(
        formatSwitchReport(
          withCompanion("Lurrus of the Dream-Den"),
          "oathbreaker",
          NO_BANS
        ).companion
      ).toEqual({ kind: "companionNotInFormat", format: "oathbreaker" });
    });

    it("is reported by the target format's rule, not by the deck's own", () => {
      const lutri = withCompanion("Lutri, the Spellchaser");

      expect(formatSwitchReport(lutri, "brawl", NO_BANS).companion).toEqual({
        kind: "companionBanned",
        format: "brawl",
      });
      expect(formatSwitchReport(lutri, "modern", NO_BANS).companion).toBeNull();
    });

    it("breaks nothing when the deck has none", () => {
      expect(
        formatSwitchReport(aDeck({ companion: null }), "oathbreaker", NO_BANS)
          .companion
      ).toBeNull();
    });
  });

  it("names a banned card once, from the command zone or the main deck", () => {
    const deck = aDeck({
      commander: aDeckCard({ id: "golos", name: "Golos, Tireless Pilgrim" }),
      cards: [
        aDeckCard({ id: "ring-a", name: "Sol Ring" }),
        aDeckCard({ id: "ring-b", name: "Sol Ring" }),
        aDeckCard({ id: "ring-side", name: "Mana Crypt", zone: "sideboard" }),
      ],
    });
    const bans: FormatBans = {
      ...NO_BANS,
      banned: new Set(["Golos, Tireless Pilgrim", "Sol Ring", "Mana Crypt"]),
    };

    expect(formatSwitchReport(deck, "brawl", bans).banned).toEqual([
      "Golos, Tireless Pilgrim",
      "Sol Ring",
    ]);
  });

  // Duel Commander rule 304.2: such a card "may be in the 99", so the main deck keeps it.
  it("names a commander or partner the target bans as commander, and no card of the main deck", () => {
    const deck = aDeck({
      commander: aDeckCard({ id: "lumra", name: "Lumra, Bellow of the Woods" }),
      partner: aDeckCard({ id: "tymna", name: "Tymna the Weaver" }),
      cards: [aDeckCard({ id: "ragavan", name: "Ragavan, Nimble Pilferer" })],
    });
    const notAsCommander = new Set([
      "Lumra, Bellow of the Woods",
      "Tymna the Weaver",
      "Ragavan, Nimble Pilferer",
    ]);

    expect(
      formatSwitchReport(deck, "duel", {
        banned: new Set(),
        notAsCommander,
      }).bannedAsCommander
    ).toEqual(["Lumra, Bellow of the Woods", "Tymna the Weaver"]);
  });
});
