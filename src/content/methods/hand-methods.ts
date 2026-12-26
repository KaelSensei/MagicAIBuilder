/**
 * How the figures on opening hands and draws are computed (I-34 requirement
 * 6.1). How to add or change one: `methods.ts`.
 *
 * @module content/methods/hand-methods
 */
import type { Method } from "@/lib/methods/method";
import { glossaryTerm, WILSON_INTERVAL } from "./sources";

export const HAND_METHODS: readonly Method[] = [
  {
    id: "draw-odds",
    name: { en: "Draw odds", fr: "Probabilités de pioche" },
    evidence: "computed",
    shownIn: {
      en: "On a deck, in “{drawOddsPanel}”. “{turnOnePanel}”, in the statistics, is counted the same way.",
      fr: "Sur un deck, dans « {drawOddsPanel} ». « {turnOnePanel} », dans les statistiques, se compte de la même façon.",
    },
    definition: {
      en: "The exact chance that the cards you have drawn hold at least as many lands, or copies of a card, as you ask for. Nothing is drawn at random: the same deck always gives the same answer.",
      fr: "La probabilité exacte que les cartes piochées contiennent au moins autant de terrains, ou d’exemplaires d’une carte, que vous le demandez. Rien n’est tiré au hasard : le même deck donne toujours la même réponse.",
    },
    counted: {
      en: "The possible draws that hold enough of the cards you look for.",
      fr: "Les pioches possibles qui contiennent assez de cartes recherchées.",
    },
    outOf: {
      en: "Every possible draw of that size from your library, all equally likely (the hypergeometric distribution).",
      fr: "Toutes les pioches possibles de cette taille dans votre bibliothèque, toutes aussi probables (loi hypergéométrique).",
    },
    threshold: {
      en: "No figure when the library is empty, or holds fewer cards than the draw. The table of lands by turn stops at turn {lastLandDropTurn}.",
      fr: "Aucun chiffre si la bibliothèque est vide ou contient moins de cartes que la pioche. Le tableau des terrains par tour s’arrête au tour {lastLandDropTurn}.",
    },
    limits: {
      en: [
        "Mulligans, extra draws and ramp are not counted.",
        "Your turn 1 has a draw when more than two players start the game. With two players, we count as the one who plays first, who skips that draw.",
      ],
      fr: [
        "Ni les mulligans, ni les pioches supplémentaires, ni l’accélération de mana ne sont comptés.",
        "Votre tour 1 comprend une pioche quand la partie commence à plus de deux joueurs. À deux, nous comptons comme pour celui qui commence, qui n’a pas cette pioche.",
      ],
    },
    sources: [
      { kind: "rule", rule: "103.5" },
      { kind: "rule", rule: "103.8a" },
      { kind: "rule", rule: "103.8c" },
      { kind: "code", file: "src/lib/deck/draw-odds.ts", initiative: "I-97" },
      { kind: "code", file: "src/lib/deck/opening-hand-lands.ts" },
      { kind: "code", file: "src/lib/deck/turn-one.ts" },
    ],
  },
  {
    id: "opening-simulation",
    name: { en: "Simulated opening hands", fr: "Mains de départ simulées" },
    evidence: "computed",
    shownIn: {
      en: "On a deck, in “{simulationPanel}”.",
      fr: "Sur un deck, dans « {simulationPanel} ».",
    },
    definition: {
      en: "We play the start of {simulatedGames} games with your deck: an opening hand, mulligans by the keep rule you choose, then the draws up to turn {lastSimulatedTurn}. The result is how often something happened.",
      fr: "Nous jouons le début de {simulatedGames} parties avec votre deck : une main de départ, des mulligans selon la règle que vous choisissez, puis les pioches jusqu’au tour {lastSimulatedTurn}. Le résultat dit à quelle fréquence une chose est arrivée.",
    },
    counted: {
      en: "The games with a land to play every turn, or with a land for a given color. For hands, the ones the rule keeps.",
      fr: "Les parties avec un terrain à jouer à chaque tour, ou avec un terrain pour une couleur donnée. Pour les mains, celles que la règle garde.",
    },
    outOf: {
      en: "All the games played. For hands, the ones dealt at that size.",
      fr: "Toutes les parties jouées. Pour les mains, celles distribuées à cette taille.",
    },
    threshold: {
      en: "The main deck needs at least one land, and enough cards to draw through turn {lastSimulatedTurn}.",
      fr: "Le deck principal doit contenir au moins un terrain, et assez de cartes pour piocher jusqu’au tour {lastSimulatedTurn}.",
    },
    limits: {
      en: [
        "The likely range beside each result is a 95% Wilson interval: how far luck alone can move the figure.",
        "The deck plays alone, and only lands make mana: no opponent, no mana rock, no creature.",
        "The seed decides every shuffle: the same seed and the same deck give the same figures.",
        "To compare two versions of a deck, both play the same shuffles. We only speak of a difference when luck hardly explains it.",
      ],
      fr: [
        "La fourchette probable, à côté de chaque résultat, est un intervalle de Wilson à 95 % : l’écart que le hasard seul peut donner au chiffre.",
        "Le deck joue seul et seuls les terrains produisent du mana : ni adversaire, ni artefact de mana, ni créature.",
        "La graine décide de tous les mélanges : la même graine et le même deck donnent les mêmes chiffres.",
        "Pour comparer deux versions d’un deck, les deux jouent les mêmes mélanges. Nous ne parlons de différence que si le hasard ne l’explique guère.",
      ],
    },
    sources: [
      WILSON_INTERVAL,
      { kind: "rule", rule: "103.5" },
      {
        kind: "code",
        file: "src/lib/playtest/opening-simulation/play-games.ts",
        initiative: "I-21",
      },
      {
        kind: "code",
        file: "src/lib/playtest/opening-simulation/paired-difference.ts",
      },
    ],
  },
  {
    id: "keep-advice",
    name: { en: "Keep or mulligan", fr: "Garder ou faire un mulligan" },
    evidence: "computed",
    shownIn: {
      en: "In a deck’s playtest, on the opening hand and in “{keepDrill}”.",
      fr: "Dans le test de jeu d’un deck, sur la main de départ et dans « {keepDrill} ».",
    },
    definition: {
      en: "Whether a hand of seven cards is worth keeping, from tables we computed once for each bracket. They compare the mana you would spend over the first turns if you keep, and if you take a mulligan.",
      fr: "S’il vaut mieux garder une main de sept cartes, d’après des tableaux que nous avons calculés une fois pour chaque bracket. Ils comparent le mana que vous dépenseriez pendant les premiers tours en gardant la main, et en faisant un mulligan.",
    },
    counted: {
      en: "The lands of the hand, and its ramp with a mana value of {cheapRamp} or less.",
      fr: "Les terrains de la main, et ses cartes d’accélération de mana d’une valeur de mana de {cheapRamp} ou moins.",
    },
    outOf: {
      en: "The margin shown is a percentage of the mana spent after a mulligan.",
      fr: "L’écart affiché est un pourcentage du mana dépensé après un mulligan.",
    },
    threshold: {
      en: "Closer than {clearMargin} either way, it is a judgment call. There is no advice for hands of six cards or fewer, nor outside Commander.",
      fr: "À moins de {clearMargin} d’écart, dans un sens ou dans l’autre, la décision est serrée. Il n’y a pas d’avis pour les mains de six cartes ou moins, ni hors du Commander.",
    },
    limits: {
      en: [
        "The tables come from a typical deck of each bracket, not from yours.",
        "The simulated deck plays alone, without colors: no opponent, and every spell counts only for its mana.",
        "Each deck was dealt {keepModelHands} simulated hands of each size.",
      ],
      fr: [
        "Les tableaux viennent d’un deck type de chaque bracket, pas du vôtre.",
        "Le deck simulé joue seul et sans couleurs : pas d’adversaire, et chaque sort ne compte que pour son mana.",
        "Chaque deck a reçu {keepModelHands} mains simulées de chaque taille.",
      ],
    },
    sources: [
      glossaryTerm("free-mulligan", {
        en: "free mulligan",
        fr: "mulligan gratuit",
      }),
      { kind: "rule", rule: "103.5c" },
      {
        kind: "code",
        file: "src/lib/playtest/keep-rules.ts",
        initiative: "I-28",
      },
      {
        kind: "code",
        file: "docs/product/guides/commander-mulligans-curves-and-play-style.md",
      },
    ],
  },
];
