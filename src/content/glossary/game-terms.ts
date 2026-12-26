/**
 * The glossary's words of the rules and of the Commander format (I-64 requirement 2.5).
 * How to add or change one: `terms.ts`.
 *
 * @module content/glossary/game-terms
 */
import type { GlossaryTerm } from "@/lib/glossary/term";
import { BANNED_LIST, CARD_LISTS } from "./sources";

export const GAME_TERMS: readonly GlossaryTerm[] = [
  {
    id: "free-mulligan",
    name: { en: "Free mulligan", fr: "Mulligan gratuit" },
    aliases: { en: ["mull"], fr: ["mull", "free mulligan"] },
    short: {
      en: "Your first mulligan, when the game starts with more than two players or is a Brawl game: you draw a new hand and put no card on the bottom of your library.",
      fr: "Votre premier mulligan, quand la partie commence à plus de deux joueurs ou se joue en Brawl : vous piochez une nouvelle main sans mettre de carte au-dessous de votre bibliothèque.",
    },
    basis: "official",
    sources: [
      { kind: "rule", rule: "103.5c" },
      { kind: "rule", rule: "800.1" },
    ],
  },
  {
    id: "london-mulligan",
    name: {
      en: "London mulligan",
      fr: "Mulligan de Londres (London mulligan)",
    },
    aliases: { en: ["mull"], fr: ["mull"] },
    short: {
      en: "Today’s mulligan rule: shuffle your hand into your library, draw a full new hand, then put one card on the bottom for each mulligan you have taken so far. A free mulligan does not count.",
      fr: "La règle actuelle du mulligan : mélangez votre main dans votre bibliothèque, piochez une main complète, puis mettez au-dessous une carte par mulligan fait jusqu’ici. Un mulligan gratuit ne compte pas.",
    },
    basis: "official",
    sources: [
      { kind: "rule", rule: "103.5" },
      { kind: "rule", rule: "103.5c" },
    ],
  },
  {
    id: "color-identity",
    name: { en: "Color identity", fr: "Identité couleur" },
    aliases: {
      en: ["colour identity"],
      fr: ["identité de couleur", "color identity"],
    },
    short: {
      en: "The colors of the mana symbols in a card’s cost and rules text, plus any color its own text or color indicator gives it. In a Commander deck, all of them must be in your commander’s color identity.",
      fr: "Les couleurs des symboles de mana du coût et du texte de règles d’une carte, plus celles que son texte ou son indicateur de couleur lui donne. Dans un deck Commander, toutes doivent être dans l’identité de votre commandant.",
    },
    basis: "official",
    sources: [
      { kind: "rule", rule: "903.4" },
      { kind: "rule", rule: "903.5c" },
    ],
  },
  {
    id: "commander",
    name: { en: "Commander", fr: "Commandant" },
    aliases: { en: [], fr: ["commander"] },
    short: {
      en: "The legendary card that leads your deck, usually a creature. It starts the game in the command zone, and each time you cast it from there costs two more mana than the last.",
      fr: "La carte légendaire qui mène votre deck, le plus souvent une créature. Elle commence la partie dans la zone de commandement ; chaque lancer depuis cette zone coûte ensuite deux manas de plus que le précédent.",
    },
    basis: "official",
    sources: [
      { kind: "rule", rule: "903.3" },
      { kind: "rule", rule: "903.6" },
      { kind: "rule", rule: "903.8" },
    ],
  },
  {
    id: "companion",
    name: { en: "Companion", fr: "Compagnon" },
    aliases: { en: [], fr: ["companion"] },
    short: {
      en: "A card with the companion ability that waits outside your deck. If your starting deck meets its condition, you may once per game, during your turn, pay three mana to put it into your hand.",
      fr: "Une carte avec la capacité compagnon, qui attend hors de votre deck. Si votre deck de départ remplit sa condition, vous pouvez une fois par partie, pendant votre tour, payer trois manas pour la mettre dans votre main.",
    },
    basis: "official",
    sources: [{ kind: "rule", rule: "702.139a" }],
  },
  {
    id: "singleton",
    name: { en: "Singleton", fr: "Singleton" },
    aliases: {
      en: ["one copy"],
      fr: ["un seul exemplaire", "exemplaire unique"],
    },
    short: {
      en: "The rule that each card of a Commander deck has a different English name, so you play one copy of each. Basic lands are the exception, with the few cards whose own text says otherwise.",
      fr: "La règle qui veut que chaque carte d’un deck Commander ait un nom anglais différent : vous en jouez donc un seul exemplaire. Exceptions : les terrains de base, et les rares cartes dont le texte dit le contraire.",
    },
    basis: "official",
    sources: [
      { kind: "rule", rule: "903.5b" },
      { kind: "rule", rule: "101.1" },
    ],
  },
  {
    id: "banned-list",
    name: { en: "Banned list", fr: "Liste des cartes bannies" },
    aliases: {
      en: ["banlist", "banned card", "ban"],
      fr: ["banlist", "liste de ban", "carte bannie", "ban"],
    },
    short: {
      en: "The cards you may not put in a deck of a given format. Wizards publishes the Commander list and changes it from time to time.",
      fr: "Les cartes que vous ne pouvez pas mettre dans un deck d’un format donné. Wizards publie la liste du Commander et la modifie de temps en temps.",
    },
    basis: "official",
    sources: [BANNED_LIST, CARD_LISTS],
  },
];
