/**
 * Contract between the builder and `POST /api/ai/suggest`: the body
 * `buildSuggestPayload` writes for a deck the builder scored must pass the
 * route's `suggestSchema`, or the AI panel would be refused with a 400. The
 * bracket warnings are pinned byte for byte: they are part of the prompt.
 */
import { describe, expect, it } from "vitest";
import { scoreBracket } from "@/lib/deck/bracket";
import type { DeckStats } from "@/lib/deck/analysis-types";
import { computeDeckStats } from "@/lib/deck/stats";
import { aDeckStats, aTwoCardInfinite } from "@/lib/deck/testing/bracket-decks";
import type { Deck } from "@/lib/deck/types";
import { suggestSchema } from "@/lib/validation/ai";
import type { Combo } from "@/modules/combos";
import { aDeckCard } from "@/test/builders/card";
import { aDeck } from "@/test/builders/deck";
import { buildSuggestPayload } from "./suggest-payload";

const TALRAND = aDeckCard({
  id: "talrand",
  name: "Talrand, Sky Summoner",
  typeLine: "Legendary Creature — Merfolk Wizard",
  colorIdentity: ["U"],
  category: "commander",
});

/**
 * The body the builder posts for `deck`, through JSON as `fetch` sends it.
 *
 * @param deck - the deck the AI panel analyses
 * @returns the parsed JSON body
 */
function postedBody(deck: Deck): unknown {
  const stats = computeDeckStats(deck);
  const score = scoreBracket(deck, stats);
  const payload = buildSuggestPayload(
    deck,
    stats,
    score,
    score?.overall ?? deck.targetBracket,
    { budgetPerCard: 2.5, question: { type: "weakest-card" } }
  );
  return JSON.parse(JSON.stringify(payload));
}

describe("buildSuggestPayload", () => {
  it("writes a body the suggest route accepts for a scored deck", () => {
    const deck = aDeck({
      commander: TALRAND,
      cards: [
        aDeckCard({ id: "sol-ring", name: "Sol Ring", category: "ramp" }),
        aDeckCard({
          id: "rhystic",
          name: "Rhystic Study",
          colorIdentity: ["U"],
          isGameChanger: true,
          category: "draw",
        }),
      ],
    });

    expect(suggestSchema.safeParse(postedBody(deck)).error).toBeUndefined();
  });

  it("writes a body the suggest route accepts when every card breaks the commander's colour identity", () => {
    const deck = aDeck({
      commander: TALRAND,
      cards: Array.from({ length: 99 }, (_, index) =>
        aDeckCard({
          id: `red-${index}`,
          name: `Goblin Bushwhacker Variant ${String(index).padStart(2, "0")}`,
          colorIdentity: ["R"],
        })
      ),
    });

    const parsed = suggestSchema.safeParse(postedBody(deck));

    expect(parsed.error).toBeUndefined();
    expect(parsed.data?.bracketWarnings).toContainEqual(
      expect.stringMatching(/^Color identity violations: Goblin Bushwhacker/)
    );
  });
});

/** What the prompt's warnings are read from. */
interface WarnedDeck {
  readonly deck?: Partial<Deck>;
  readonly stats?: Partial<DeckStats>;
  readonly combos?: readonly Combo[];
}

/** The bracket warnings the assistant receives for this deck. */
function promptWarnings({ deck, stats, combos }: WarnedDeck) {
  const warned = aDeck(deck);
  const warnedStats = aDeckStats(stats);
  const score = scoreBracket(warned, warnedStats, combos);
  return buildSuggestPayload(warned, warnedStats, score, 2).bracketWarnings;
}

/** A deck led by a white commander, with this companion. */
function withCompanion(name: string, rest: Partial<Deck> = {}): Partial<Deck> {
  return {
    commander: aDeckCard({
      name: "Isamaru, Hound of Konda",
      typeLine: "Legendary Creature — Dog",
      cmc: 1,
      colorIdentity: ["W"],
    }),
    companion: aDeckCard({ name, category: "companion" }),
    ...rest,
  };
}

describe("buildSuggestPayload: the assistant reads English warnings", () => {
  it.each<{ name: string; warned: WarnedDeck; warnings: readonly string[] }>([
    { name: "a deck with nothing to warn about", warned: {}, warnings: [] },
    {
      name: "banned cards, sorted and named once",
      warned: {
        stats: { bannedCards: ["Mana Crypt", "Griselbrand", "Mana Crypt"] },
      },
      warnings: ["Banned cards in deck: Griselbrand, Mana Crypt"],
    },
    {
      name: "cards outside the colour identity",
      warned: { stats: { colorIdentityViolations: ["Opt", "Lightning Bolt"] } },
      warnings: ["Color identity violations: Lightning Bolt, Opt"],
    },
    {
      name: "one two-card combo",
      warned: { combos: [aTwoCardInfinite("A", "B")] },
      warnings: [
        "1 infinite 2-card combo detected — Bracket 4 minimum: Brackets 1–3 allow none",
      ],
    },
    {
      name: "two two-card combos",
      warned: {
        combos: [aTwoCardInfinite("A", "B"), aTwoCardInfinite("C", "D")],
      },
      warnings: [
        "2 infinite 2-card combos detected — Bracket 4 minimum: Brackets 1–3 allow none",
      ],
    },
    {
      name: "Game Changers Bracket 3 admits",
      warned: {
        stats: {
          gameChangersCount: 2,
          gameChangersList: ["Smothering Tithe", "Cyclonic Rift"],
        },
      },
      warnings: ["2 Game Changer(s): Cyclonic Rift, Smothering Tithe"],
    },
    {
      name: "more Game Changers than Bracket 3 admits",
      warned: {
        stats: { gameChangersCount: 4, gameChangersList: ["A", "B", "C", "D"] },
      },
      warnings: ["4 Game Changers detected — deck is Bracket 4 minimum"],
    },
    {
      name: "a short list",
      warned: { stats: { ramp: 5, draw: 4, lands: 32, totalCards: 99 } },
      warnings: [
        "Low ramp count (5) — recommend 8–12",
        "Low card draw (4) — recommend 8–12",
        "Low land count (32) — recommend 33–38",
        "Deck has only 99/100 cards",
      ],
    },
    {
      name: "a list exactly at each threshold",
      warned: { stats: { ramp: 6, draw: 5, lands: 33, totalCards: 100 } },
      warnings: [],
    },
    {
      name: "Lutri as companion, outside the commander's colours",
      warned: {
        deck: withCompanion("Lutri, the Spellchaser", {
          companion: aDeckCard({
            name: "Lutri, the Spellchaser",
            colorIdentity: ["R", "U"],
          }),
        }),
      },
      warnings: [
        "Lutri is banned as a companion in Commander.",
        "Companion color identity (U, R) is outside commander identity",
      ],
    },
    {
      name: "Lurrus beside three costly permanents",
      warned: {
        deck: withCompanion("Lurrus of the Dream-Den", {
          cards: ["C", "A", "B"].map((name) =>
            aDeckCard({ id: name, name, typeLine: "Artifact", cmc: 3 })
          ),
        }),
      },
      warnings: [
        "Companion needs mana value ≤ 2 on each permanent card; check: A, B, C",
      ],
    },
    {
      name: "Lurrus beside four costly permanents",
      warned: {
        deck: withCompanion("Lurrus of the Dream-Den", {
          cards: ["D", "C", "A", "B"].map((name) =>
            aDeckCard({ id: name, name, typeLine: "Artifact", cmc: 3 })
          ),
        }),
      },
      warnings: [
        "Companion needs mana value ≤ 2 on each permanent card; check: A, B, C, …",
      ],
    },
    {
      name: "Gyruda beside odd mana values",
      warned: { deck: withCompanion("Gyruda, Doom of Depths") },
      warnings: [
        "Companion needs even mana values on nonland cards; 1 card(s) have odd mana value",
      ],
    },
  ])("$name", ({ warned, warnings }) => {
    expect(promptWarnings(warned)).toEqual(warnings);
  });

  it("sends no warnings for a deck without a bracket score", () => {
    expect(promptWarnings({ deck: { format: "standard" } })).toBeUndefined();
  });
});
