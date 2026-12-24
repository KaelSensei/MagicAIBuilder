/**
 * Duel Commander as the shared rule functions read it (I-42 slice 3).
 *
 * The rules are the committee's: https://www.duelcommander.org/rules/duelcommander_comprehensiverules/
 * (version 2025.09.29) and https://www.duelcommander.org/banlist/ (list of 2026-11-30), both read
 * 2026-12-24. The golden cards are the specification's: Lumra is banned as commander only, Sol Ring
 * is banned in the deck.
 */
import { describe, expect, it } from "vitest";
import { getCommanderRuleIssues } from "@/lib/deck/commander-rules-check";
import {
  companionRefusalIn,
  LUTRI_SPELLCHASER_NAME,
} from "@/lib/deck/companion";
import { usualTable } from "@/lib/deck/cards-drawn";
import { deckSizeRuleInFormat } from "@/lib/deck/deck-size";
import { FORMAT_CONFIG } from "@/lib/deck/formats";
import { judgeDeckLegality, type LegalityDeckCard } from "@/lib/deck/legality";
import { deckCopyLimit } from "@/lib/deck/multiples";
import { commandZoneExceptions } from "@/lib/deck/color-identity";
import { buildSetup } from "@/lib/playtest/deal";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { aScryfallCard } from "@/test/builders/scryfall";

const LUMRA = aScryfallCard({
  id: "lumra",
  name: "Lumra, Bellow of the Woods",
  legalities: { commander: "legal", duel: "restricted" },
});
const SOL_RING = aScryfallCard({
  id: "sol-ring",
  name: "Sol Ring",
  legalities: { commander: "legal", duel: "banned" },
});

function row(
  card: { readonly id: string; readonly name: string },
  slot: Partial<Pick<LegalityDeckCard, "isCommander" | "isPartner">> = {}
): LegalityDeckCard {
  return {
    scryfallId: card.id,
    name: card.name,
    quantity: 1,
    zone: "main",
    isCommander: false,
    isPartner: false,
    ...slot,
  };
}

function judge(
  format: "duel" | "commander" | "vintage",
  cards: readonly LegalityDeckCard[]
) {
  return judgeDeckLegality({
    format,
    cards,
    scryfallCards: [LUMRA, SOL_RING],
    fetchedAt: new Date("2026-12-24T10:00:00.000Z"),
  });
}

describe("Duel Commander's rules", () => {
  // Rules 301.1, 301.2 and 104.1.
  it("asks for exactly 100 cards, one copy of each, with a commander and no sideboard", () => {
    const deck = aDeck({ format: "duel" });
    const bolt = aDeckCard({ name: "Lightning Bolt", typeLine: "Instant" });

    expect(deckSizeRuleInFormat(deck)).toMatchObject({
      minimum: 100,
      maximum: 100,
    });
    expect(
      deckCopyLimit(bolt, {
        format: "duel",
        exceptions: commandZoneExceptions(deck),
      })
    ).toBe(1);
    expect(FORMAT_CONFIG.duel).toMatchObject({
      label: "Duel Commander",
      hasCommander: true,
      hasColorIdentity: true,
      sideboardSize: 0,
    });
  });

  it("scores no bracket and advises no figure the committee does not publish", () => {
    expect(FORMAT_CONFIG.duel.hasBracketScoring).toBe(false);
    expect(FORMAT_CONFIG.duel.hasFormatStats).toBe(false);
  });

  // Rule 201.1: a two-player game, so the starting player skips the first draw (CR 103.8a).
  it("is played at a two-player table", () => {
    expect(usualTable("duel")).toBe("two-player");
  });

  // Rule 302.2 keeps companions; the banned list has "Banned as Companion": Lutri alone.
  it("takes every companion but Lutri", () => {
    expect(
      companionRefusalIn("duel", { name: LUTRI_SPELLCHASER_NAME })
    ).toEqual({ kind: "companionBanned", format: "duel" });
    expect(
      companionRefusalIn("duel", { name: "Lurrus of the Dream-Den" })
    ).toBeNull();
  });

  // Rules 401.1 and 401.2: 20 life and no free mulligan named; rule 403.1: no commander damage.
  it("is played from 20 life, with no free mulligan and no commander damage", () => {
    const deck = aDeck({
      format: "duel",
      commander: aDeckCard({ id: "talrand", name: "Talrand, Sky Summoner" }),
    });

    expect(buildSetup(deck, {})).toMatchObject({
      startingLife: 20,
      multiplayer: false,
      firstMulliganFree: false,
      commanderDamageOpponents: 0,
    });
  });

  // Rule 104.1: the colour identity rules are Commander's (CR 903.4).
  it("reports a card that makes no mana for a colorless commander", () => {
    const deck = aDeck({
      format: "duel",
      commander: aDeckCard({ id: "kozilek", name: "Kozilek" }),
      cards: [
        aDeckCard({
          id: "tower",
          name: "Command Tower",
          typeLine: "Land",
          oracleText:
            "{T}: Add one mana of any color in your commander's color identity.",
        }),
      ],
    });

    expect(getCommanderRuleIssues(deck).map((issue) => issue.cardName)).toEqual(
      ["Command Tower"]
    );
  });
});

describe("a card banned as commander only", () => {
  it.each([{ isCommander: true }, { isPartner: true }])(
    "makes a deck illegal in the command zone (%o)",
    (slot) => {
      const verdict = judge("duel", [row(LUMRA, slot)]);

      expect(verdict.legal).toBe(false);
      expect(verdict.violations).toEqual([
        { name: LUMRA.name, reason: "banned_as_commander" },
      ]);
    }
  );

  // Rule 304.2: "cannot be commanders but may be in the 99".
  it("is legal in the main deck", () => {
    expect(judge("duel", [row(LUMRA)]).violations).toEqual([]);
  });

  it("is judged by its own copies, not by a copy limit", () => {
    const twice = [row(LUMRA), { ...row(LUMRA), quantity: 2 }];

    expect(judge("duel", twice).violations).toEqual([]);
  });

  it("may lead a Commander deck, whose list is another one", () => {
    expect(judge("commander", [row(LUMRA, { isCommander: true })]).legal).toBe(
      true
    );
  });

  it("is told apart from a card banned everywhere", () => {
    expect(judge("duel", [row(SOL_RING)]).violations).toEqual([
      { name: "Sol Ring", reason: "banned" },
    ]);
    expect(judge("commander", [row(SOL_RING)]).legal).toBe(true);
  });
});
