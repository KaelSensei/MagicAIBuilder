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
  /** The "Why?" after the sentence, for a warning about a rule that is explained (I-27). */
  readonly why?: { readonly en: string; readonly fr: string };
}

const WORDINGS: readonly WordingCase[] = [
  {
    warning: { kind: "bannedCards", names: ["Griselbrand", "Mana Crypt"] },
    en: "Banned cards in deck: Griselbrand, Mana Crypt",
    fr: "Cartes bannies dans le deck : Griselbrand, Mana Crypt",
    why: { en: "Why? Ban list", fr: "Pourquoi ? Liste des cartes bannies" },
  },
  {
    warning: { kind: "colorIdentity", names: ["Lightning Bolt"] },
    en: "Color identity violations: Lightning Bolt",
    fr: "Hors de l’identité couleur du commandant : Lightning Bolt",
    why: { en: "Why? Color identity", fr: "Pourquoi ? Identité couleur" },
  },
  {
    warning: { kind: "twoCardCombos", count: 1, bracket: 4 },
    en: "1 infinite 2-card combo detected: Bracket 4 minimum, Brackets 1–3 allow none",
    fr: "1 combo infini à 2 cartes détecté : Bracket 4 minimum, les brackets 1–3 n’en autorisent aucun",
    why: { en: "Why? Two-card combos", fr: "Pourquoi ? Combos à deux cartes" },
  },
  {
    warning: { kind: "twoCardCombos", count: 3, bracket: 4 },
    en: "3 infinite 2-card combos detected: Bracket 4 minimum, Brackets 1–3 allow none",
    fr: "3 combos infinis à 2 cartes détectés : Bracket 4 minimum, les brackets 1–3 n’en autorisent aucun",
    why: { en: "Why? Two-card combos", fr: "Pourquoi ? Combos à deux cartes" },
  },
  {
    warning: { kind: "gameChangerFloor", count: 4, bracket: 4 },
    en: "4 Game Changers detected: the deck is Bracket 4 minimum",
    fr: "4 Game Changers détectés : le deck est au minimum en Bracket 4",
    why: { en: "Why? Game Changers", fr: "Pourquoi ? Game Changers" },
  },
  {
    warning: { kind: "gameChangers", count: 1, names: ["Rhystic Study"] },
    en: "1 Game Changer: Rhystic Study",
    fr: "1 Game Changer : Rhystic Study",
    why: { en: "Why? Game Changers", fr: "Pourquoi ? Game Changers" },
  },
  {
    warning: {
      kind: "gameChangers",
      count: 2,
      names: ["Cyclonic Rift", "Rhystic Study"],
    },
    en: "2 Game Changers: Cyclonic Rift, Rhystic Study",
    fr: "2 Game Changers : Cyclonic Rift, Rhystic Study",
    why: { en: "Why? Game Changers", fr: "Pourquoi ? Game Changers" },
  },
  {
    warning: { kind: "lowRamp", count: 3, advised: ADVISED },
    en: "Low ramp count (3): 8–12 recommended",
    fr: "Peu de cartes d’accélération de mana (3) : 8 à 12 recommandées",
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
    why: { en: "Why? Deck size", fr: "Pourquoi ? Taille du deck" },
  },
  {
    warning: { kind: "companionBanned", format: "commander" },
    en: "Lutri cannot be a companion in Commander.",
    fr: "Lutri ne peut pas être un compagnon en Commander.",
  },
  {
    warning: { kind: "companionBanned", format: "brawl" },
    en: "Lutri cannot be a companion in Brawl.",
    fr: "Lutri ne peut pas être un compagnon en Brawl.",
  },
  {
    warning: { kind: "companionNotInFormat", format: "oathbreaker" },
    en: "No companion works in Oathbreaker: abilities that refer to cards outside the game do nothing there (rule 906.13). The card can still be played in the deck.",
    fr: "Aucun compagnon ne fonctionne en Oathbreaker : les capacités qui désignent des cartes hors de la partie n’y ont pas d’effet (règle 906.13). La carte peut toujours être jouée dans le deck.",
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
    warning: {
      kind: "companionOddManaValue",
      names: ["Opt", "Sol Ring"],
      hasMore: false,
    },
    en: "The companion needs an even mana value on each nonland card. Check: Opt, Sol Ring",
    fr: "Le compagnon demande une valeur de mana paire sur chaque carte non-terrain. À vérifier : Opt, Sol Ring",
  },
  {
    warning: {
      kind: "companionEvenManaValue",
      names: ["Opt", "Sol Ring"],
      hasMore: false,
    },
    en: "The companion needs an odd mana value on each nonland card. Check: Opt, Sol Ring",
    fr: "Le compagnon demande une valeur de mana impaire sur chaque carte non-terrain. À vérifier : Opt, Sol Ring",
  },
  {
    warning: {
      kind: "companionLowManaValue",
      min: 3,
      names: ["Opt", "Sol Ring"],
      hasMore: false,
    },
    en: "The companion needs mana value 3 or more on each nonland card. Check: Opt, Sol Ring",
    fr: "Le compagnon demande une valeur de mana de 3 ou plus sur chaque carte non-terrain. À vérifier : Opt, Sol Ring",
  },
  {
    warning: {
      kind: "companionRepeatedSymbol",
      names: ["Opt", "Sol Ring"],
      hasMore: false,
    },
    en: "The companion needs mana costs that never repeat a mana symbol. Check: Opt, Sol Ring",
    fr: "Le compagnon demande des coûts de mana sans symbole répété. À vérifier : Opt, Sol Ring",
  },
  {
    warning: {
      kind: "companionCreatureType",
      names: ["Opt", "Sol Ring"],
      hasMore: false,
    },
    en: "The companion needs each creature card to be a Cat, Elemental, Nightmare, Dinosaur or Beast. Check: Opt, Sol Ring",
    fr: "Le compagnon demande que chaque carte de créature soit un Chat, un Élémental, un Cauchemar, un Dinosaure ou une Bête. À vérifier : Opt, Sol Ring",
  },
  {
    warning: { kind: "companionNoSharedType" },
    en: "The companion needs a card type that every nonland card shares: this deck has none",
    fr: "Le compagnon demande un type de carte commun à toutes les cartes non-terrain : ce deck n’en a pas",
  },
  {
    warning: { kind: "companionFixedDeckSize", extra: 20, deckSize: 100 },
    en: "This companion can never be used here: it needs 20 cards more than the minimum deck size, and this deck must hold exactly 100",
    fr: "Ce compagnon n’est jamais utilisable ici : il demande 20 cartes de plus que la taille de deck minimale, et ce deck doit en compter exactement 100",
  },
  {
    warning: { kind: "companionTooFewCards", needed: 120, count: 101 },
    en: "The companion needs at least 120 cards in the deck: it has 101",
    fr: "Le compagnon demande au moins 120 cartes dans le deck : il en a 101",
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
  it.each(WORDINGS)("words it in French: $fr", ({ warning, fr, why }) => {
    renderWithIntl(<BracketWarnings warnings={[warning]} mismatch={null} />, {
      locale: "fr",
    });

    expect(screen.getByRole("listitem").textContent).toBe(
      why ? `${fr} ${why.fr}` : fr
    );
  });

  it.each(WORDINGS)("words it in English: $en", ({ warning, en, why }) => {
    renderWithIntl(<BracketWarnings warnings={[warning]} mismatch={null} />);

    expect(screen.getByRole("listitem").textContent).toBe(
      why ? `${en} ${why.en}` : en
    );
  });
});

/** The status icon of the group of warnings whose heading starts with `title`. */
function statusOfGroup(title: RegExp): string | null | undefined {
  return screen
    .getByRole("heading", { name: title })
    .querySelector("[data-status]")
    ?.getAttribute("data-status");
}

describe("BracketWarnings: the icon of each group", () => {
  it("draws an error, a warning and an advice with three different icons", () => {
    renderWithIntl(
      <BracketWarnings
        warnings={[
          { kind: "bannedCards", names: ["Mana Crypt"] },
          { kind: "lowRamp", count: 2, advised: ADVISED },
          { kind: "gameChangers", count: 1, names: ["Rhystic Study"] },
        ]}
        mismatch={null}
      />
    );

    expect(statusOfGroup(/^Legality errors/)).toBe("error");
    expect(statusOfGroup(/^Strategic suggestions/)).toBe("warn");
    expect(statusOfGroup(/^Optional advice/)).toBe("info");
  });
});
