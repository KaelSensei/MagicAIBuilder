/**
 * The words of the warnings under the bracket badge and in the companion's row (I-04 AC-04-07):
 * every kind of warning in both served languages, from the real catalogs.
 */
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { DeckWarning } from "@/lib/deck/deck-warning";
import { renderWithIntl } from "@/test/render-with-intl";
import { BracketWarnings } from "./BracketWarnings";

const ADVISED = { min: 8, max: 12 };

interface WordingCase {
  readonly warning: DeckWarning;
  readonly en: string;
  readonly fr: string;
}

const WORDINGS: readonly WordingCase[] = [
  {
    warning: { kind: "bannedCards", names: ["Griselbrand", "Mana Crypt"] },
    en: "Banned cards in deck: Griselbrand, Mana Crypt",
    fr: "Cartes bannies dans le deck : Griselbrand, Mana Crypt",
  },
  {
    warning: { kind: "colorIdentity", names: ["Lightning Bolt"] },
    en: "Color identity violations: Lightning Bolt",
    fr: "Hors de l’identité couleur du commandant : Lightning Bolt",
  },
  {
    warning: { kind: "twoCardCombos", count: 1, bracket: 4 },
    en: "1 infinite 2-card combo detected: Bracket 4 minimum, Brackets 1–3 allow none",
    fr: "1 combo infini à 2 cartes détecté : Bracket 4 minimum, les brackets 1–3 n’en autorisent aucun",
  },
  {
    warning: { kind: "twoCardCombos", count: 3, bracket: 4 },
    en: "3 infinite 2-card combos detected: Bracket 4 minimum, Brackets 1–3 allow none",
    fr: "3 combos infinis à 2 cartes détectés : Bracket 4 minimum, les brackets 1–3 n’en autorisent aucun",
  },
  {
    warning: { kind: "gameChangerFloor", count: 4, bracket: 4 },
    en: "4 Game Changers detected: the deck is Bracket 4 minimum",
    fr: "4 Game Changers détectés : le deck est au minimum en Bracket 4",
  },
  {
    warning: { kind: "gameChangers", count: 1, names: ["Rhystic Study"] },
    en: "1 Game Changer: Rhystic Study",
    fr: "1 Game Changer : Rhystic Study",
  },
  {
    warning: {
      kind: "gameChangers",
      count: 2,
      names: ["Cyclonic Rift", "Rhystic Study"],
    },
    en: "2 Game Changers: Cyclonic Rift, Rhystic Study",
    fr: "2 Game Changers : Cyclonic Rift, Rhystic Study",
  },
  {
    warning: { kind: "lowRamp", count: 3, advised: ADVISED },
    en: "Low ramp count (3): 8–12 recommended",
    fr: "Peu de cartes de rampe (3) : 8 à 12 recommandées",
  },
  {
    warning: { kind: "lowDraw", count: 4, advised: ADVISED },
    en: "Low card draw (4): 8–12 recommended",
    fr: "Peu de cartes de pioche (4) : 8 à 12 recommandées",
  },
  {
    warning: { kind: "lowLands", count: 30, advised: { min: 33, max: 38 } },
    en: "Low land count (30): 33–38 recommended",
    fr: "Peu de terrains (30) : 33 à 38 recommandés",
  },
  {
    warning: { kind: "incompleteDeck", count: 60, deckSize: 100 },
    en: "Deck has only 60/100 cards",
    fr: "Le deck ne compte que 60 cartes sur 100",
  },
  {
    warning: { kind: "companionBanned" },
    en: "Lutri is banned as a companion in Commander.",
    fr: "Lutri est bannie comme compagnon en Commander.",
  },
  {
    warning: { kind: "companionColors", colors: ["U", "R"] },
    en: "The companion's color identity (U, R) is outside the commander's",
    fr: "L’identité couleur du compagnon (U, R) sort de celle du commandant",
  },
  {
    warning: {
      kind: "companionManaValue",
      max: 2,
      names: ["Kenrith", "Sun Titan"],
      hasMore: false,
    },
    en: "The companion needs mana value 2 or less on each permanent card. Check: Kenrith, Sun Titan",
    fr: "Le compagnon demande une valeur de mana de 2 ou moins sur chaque carte de permanent. À vérifier : Kenrith, Sun Titan",
  },
  {
    warning: {
      kind: "companionManaValue",
      max: 2,
      names: ["A", "B", "C"],
      hasMore: true,
    },
    en: "The companion needs mana value 2 or less on each permanent card. Check: A, B, C, …",
    fr: "Le compagnon demande une valeur de mana de 2 ou moins sur chaque carte de permanent. À vérifier : A, B, C, …",
  },
  {
    warning: { kind: "companionOddManaValue", count: 1 },
    en: "The companion needs even mana values on nonland cards: 1 card has an odd one",
    fr: "Le compagnon demande des valeurs de mana paires sur les cartes non-terrain : 1 carte en a une impaire",
  },
  {
    warning: { kind: "companionOddManaValue", count: 3 },
    en: "The companion needs even mana values on nonland cards: 3 cards have an odd one",
    fr: "Le compagnon demande des valeurs de mana paires sur les cartes non-terrain : 3 cartes en ont une impaire",
  },
  {
    warning: { kind: "companionMulticolor", count: 2 },
    en: "The companion needs one color at most on each card: 2 cards have more",
    fr: "Le compagnon demande une seule couleur au plus par carte : 2 cartes en ont plusieurs",
  },
  {
    warning: { kind: "companionNonlandLimit", max: 40, count: 62 },
    en: "The companion allows at most 40 nonland cards: the deck has 62",
    fr: "Le compagnon autorise au plus 40 cartes non-terrain : le deck en a 62",
  },
];

describe("BracketWarnings: the player's language", () => {
  it.each(WORDINGS)("words it in French: $fr", ({ warning, fr }) => {
    renderWithIntl(<BracketWarnings warnings={[warning]} mismatch={null} />, {
      locale: "fr",
    });

    expect(screen.getByRole("listitem").textContent).toBe(fr);
  });

  it.each(WORDINGS)("words it in English: $en", ({ warning, en }) => {
    renderWithIntl(<BracketWarnings warnings={[warning]} mismatch={null} />);

    expect(screen.getByRole("listitem").textContent).toBe(en);
  });
});
