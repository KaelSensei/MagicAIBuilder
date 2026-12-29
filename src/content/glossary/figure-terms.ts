/**
 * The glossary's words for the figures of a deck's statistics that the methods
 * page does not describe (I-64 requirement 4.3). How to add or change one:
 * `terms.ts`; the info buttons read them through `lib/help/stat-registry.ts`.
 *
 * @module content/glossary/figure-terms
 */
import { COMMANDER_SPELLBOOK } from "@/content/methods/sources";
import type { GlossaryTerm } from "@/lib/glossary/term";

export const FIGURE_TERMS: readonly GlossaryTerm[] = [
  {
    id: "mana-curve",
    name: { en: "Mana curve", fr: "Courbe de mana" },
    aliases: { en: ["curve"], fr: ["courbe", "mana curve"] },
    short: {
      en: "How many cards your deck has at each mana value. The last bar also holds every card above it. Your commander counts; cards filed as lands do not.",
      fr: "Le nombre de cartes de votre deck pour chaque valeur de mana. La dernière barre compte aussi toutes les cartes plus chères. Votre commandant est compté ; les cartes rangées parmi les terrains ne le sont pas.",
    },
    basis: "product",
    sources: [
      {
        kind: "code",
        file: "src/lib/deck/curve-breakdown.ts",
        initiative: "I-37",
      },
      { kind: "code", file: "src/lib/deck/stats.ts" },
    ],
  },
  {
    id: "color-distribution",
    name: { en: "Color distribution", fr: "Répartition des couleurs" },
    aliases: {
      en: ["mana symbols", "pips"],
      fr: ["symboles de mana", "pips"],
    },
    short: {
      en: "The colored mana symbols in the costs of your cards, lands left out. A two-color hybrid symbol counts as half for each color. A card without a mana cost counts once for each color of its color identity.",
      fr: "Les symboles de mana colorés dans les coûts de vos cartes, terrains exclus. Un symbole hybride de deux couleurs compte pour moitié dans chacune. Une carte sans coût de mana compte une fois pour chaque couleur de son identité.",
    },
    basis: "product",
    sources: [
      { kind: "code", file: "src/lib/deck/played-deck-counts.ts" },
      { kind: "code", file: "src/lib/mana/parse.ts" },
    ],
  },
  {
    id: "deck-checks",
    name: { en: "Deck checks", fr: "Vérifications du deck" },
    aliases: {
      en: ["targets", "ramp", "card draw", "removal"],
      fr: ["repères", "accélération de mana", "pioche", "retrait"],
    },
    short: {
      en: "Your lands, ramp, card draw and removal, each beside the number we suggest for your deck’s target bracket. These numbers are ours, not limits from Wizards: a good deck can have others.",
      fr: "Vos terrains, votre accélération de mana, votre pioche et votre retrait, chacun à côté du nombre que nous suggérons pour le bracket cible du deck. Ces nombres sont les nôtres, pas des limites de Wizards : un bon deck peut en avoir d’autres.",
    },
    basis: "product",
    sources: [
      { kind: "code", file: "src/components/deck/DeckStats.tsx" },
      {
        kind: "code",
        file: "docs/product/guides/commander-deckbuilding-by-bracket.md",
        initiative: "I-28",
      },
    ],
  },
  {
    id: "combo",
    name: { en: "Combo", fr: "Combo" },
    aliases: { en: ["combos"], fr: ["combos"] },
    short: {
      en: "Cards that do together what none does alone, such as an endless loop or a win. A deck’s Combos panel lists the ones Commander Spellbook knows whose named cards are all in the deck.",
      fr: "Des cartes qui font ensemble ce qu’aucune ne fait seule, comme une boucle sans fin ou une victoire. Le panneau Combos d’un deck montre ceux que Commander Spellbook connaît et dont toutes les cartes nommées sont dans le deck.",
    },
    basis: "community",
    sources: [
      COMMANDER_SPELLBOOK,
      {
        kind: "code",
        file: "src/modules/combos/infrastructure/find-my-combos.ts",
      },
    ],
  },
];
