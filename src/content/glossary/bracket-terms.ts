/**
 * The glossary's words of the official brackets, and cEDH (I-64 requirement 2.4).
 * How to add or change one: `terms.ts`.
 *
 * @module content/glossary/bracket-terms
 */
import type { GlossaryTerm } from "@/lib/glossary/term";
import {
  BRACKETS,
  BRACKETS_LAUNCH,
  CARD_LISTS,
  COMMANDER_FORMAT,
  methodOf,
} from "./sources";

export const BRACKET_TERMS: readonly GlossaryTerm[] = [
  {
    id: "bracket",
    name: { en: "Bracket", fr: "Catégorie (bracket)" },
    aliases: { en: [], fr: [] },
    short: {
      en: "One of Wizards’ {bracketCount} levels for matching Commander decks that want the same kind of game: {bracketNames}. It helps you talk before a game; it is not a rule of play.",
      fr: "L’un des {bracketCount} niveaux de Wizards pour réunir des decks Commander qui veulent le même genre de partie : {bracketNames} (noms traduits par nous). Il aide à en parler avant de jouer ; ce n’est pas une règle du jeu.",
    },
    basis: "official",
    sources: [
      COMMANDER_FORMAT,
      BRACKETS,
      methodOf("bracket-estimate", {
        en: "How we estimate a bracket",
        fr: "Comment nous estimons un bracket",
      }),
    ],
  },
  {
    id: "game-changer",
    name: { en: "Game Changer", fr: "Carte à impact (Game Changer)" },
    aliases: { en: ["GC"], fr: ["GC"] },
    short: {
      en: "A card on Wizards’ list of cards that can dramatically warp a Commander game. A deck may hold {gameChangerLimits}. Those listed as permanent fast mana also have a limit of their own.",
      fr: "Une carte que Wizards range parmi celles qui peuvent bouleverser une partie de Commander. Un deck en admet : {gameChangerLimits}. Celles de mana rapide permanent ont aussi leur propre limite.",
    },
    basis: "official",
    sources: [COMMANDER_FORMAT, BRACKETS, CARD_LISTS],
  },
  {
    id: "two-card-combo",
    name: { en: "Two-card combo", fr: "Combo à deux cartes" },
    aliases: { en: [], fr: [] },
    short: {
      en: "Two cards that together win the game, lock it or start a loop. In {comboFreeBrackets}, a deck is not built to make one.",
      fr: "Deux cartes qui, ensemble, gagnent la partie, la bloquent ou lancent une boucle. En {comboFreeBrackets}, un deck n’est pas construit pour en faire.",
    },
    basis: "official",
    sources: [BRACKETS],
  },
  {
    id: "mass-land-denial",
    name: { en: "Mass land denial", fr: "Refus de terrains massif" },
    aliases: {
      en: ["MLD"],
      fr: ["destruction massive de terrains", "mass land denial", "MLD"],
    },
    short: {
      en: "Cards that regularly destroy, exile or return to hand several lands per player, keep lands tapped, or change the mana they make, without replacing them. None in {landDenialFreeBrackets}.",
      fr: "Des cartes qui, régulièrement, détruisent, exilent ou renvoient en main plusieurs terrains par joueur, les gardent engagés ou changent leur mana, sans les remplacer. Aucune en {landDenialFreeBrackets}.",
    },
    basis: "official",
    sources: [BRACKETS_LAUNCH, BRACKETS],
  },
  {
    id: "extra-turns",
    name: { en: "Extra turns", fr: "Tours supplémentaires" },
    aliases: { en: ["extra turn"], fr: ["tour supplémentaire", "extra turns"] },
    short: {
      en: "Turns that cards give a player on top of the usual ones. In {oneExtraTurnBrackets}, a deck is not built to take more than one.",
      fr: "Des tours que des cartes donnent à un joueur en plus des tours habituels. En {oneExtraTurnBrackets}, un deck n’est pas construit pour en prendre plus d’un.",
    },
    basis: "official",
    sources: [{ kind: "rule", rule: "500.7" }, BRACKETS],
  },
  {
    id: "cedh",
    name: { en: "cEDH", fr: "cEDH" },
    aliases: { en: ["competitive Commander"], fr: ["Commander compétitif"] },
    short: {
      en: "Competitive Commander, where winning matters more than self-expression. {unrestrictedBrackets} includes it, but is not only for it.",
      fr: "Le Commander compétitif, où gagner compte plus que s’exprimer par son deck. Il se joue en {unrestrictedBrackets}, qui ne lui est pas réservé.",
    },
    basis: "community",
    sources: [BRACKETS_LAUNCH, BRACKETS],
  },
];
