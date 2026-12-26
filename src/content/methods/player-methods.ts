/**
 * How the figures that rest on players, ours or EDHREC's, are computed (I-34
 * requirement 6.1). How to add or change one: `methods.ts`.
 *
 * @module content/methods/player-methods
 */
import { EDHREC_FAQ } from "@/content/glossary/sources";
import type { Method } from "@/lib/methods/method";
import { glossaryTerm } from "./sources";

export const PLAYER_METHODS: readonly Method[] = [
  {
    id: "inclusion",
    name: {
      en: "Share of decks that play a card",
      fr: "Part des decks qui jouent une carte",
    },
    evidence: "data",
    shownIn: {
      en: "On a deck, in “{metaPanel}”, beside each popular card.",
      fr: "Sur un deck, dans « {metaPanel} », à côté de chaque carte populaire.",
    },
    definition: {
      en: "How common a card is with your commander, by EDHREC’s count. We show EDHREC’s figure with its date; we do not recount the decks.",
      fr: "À quel point une carte est courante avec votre commandant, d’après le décompte d’EDHREC. Nous montrons le chiffre d’EDHREC avec sa date ; nous ne recomptons pas les decks.",
    },
    counted: {
      en: "The decks of that commander that play the card.",
      fr: "Les decks de ce commandant qui jouent la carte.",
    },
    outOf: {
      en: "The decks of that commander, known to EDHREC, that could play it.",
      fr: "Les decks de ce commandant, connus d’EDHREC, qui pourraient la jouer.",
    },
    threshold: {
      en: "When EDHREC gives both numbers of decks, they are written under the share.",
      fr: "Quand EDHREC donne les deux nombres de decks, ils sont écrits sous la part.",
    },
    limits: {
      en: [
        "Inclusion is not a recommendation: a common card may not suit your deck.",
        "EDHREC reads decks that players put online on deck-building sites. They do not stand for every player.",
        "EDHREC does not give us the period its decks cover.",
      ],
      fr: [
        "Une carte courante n’est pas une carte recommandée : elle peut ne pas convenir à votre deck.",
        "EDHREC lit les decks que des joueurs mettent en ligne sur des sites de construction de decks. Ils ne représentent pas tous les joueurs.",
        "EDHREC ne nous donne pas la période que couvrent ses decks.",
      ],
    },
    sources: [
      EDHREC_FAQ,
      glossaryTerm("inclusion", { en: "inclusion", fr: "inclusion" }),
      {
        kind: "code",
        file: "src/modules/meta-insights/infrastructure/edhrec.ts",
        initiative: "I-09",
      },
    ],
  },
  {
    id: "playtest-wins",
    name: { en: "Your playtest wins", fr: "Vos victoires en test de jeu" },
    evidence: "computed",
    shownIn: {
      en: "In a deck’s playtest, once you have recorded a result. Only you see it.",
      fr: "Dans le test de jeu d’un deck, dès que vous avez enregistré un résultat. Vous seul le voyez.",
    },
    definition: {
      en: "The share of your recorded playtests of this deck that you marked as won.",
      fr: "La part des tests de jeu de ce deck que vous avez enregistrés comme gagnés.",
    },
    counted: {
      en: "The playtests you marked as won.",
      fr: "Les tests que vous avez enregistrés comme gagnés.",
    },
    outOf: {
      en: "All the playtests you recorded with this deck, draws included.",
      fr: "Tous les tests que vous avez enregistrés avec ce deck, matchs nuls compris.",
    },
    threshold: {
      en: "The site names a trend only after playtests on {trendDays} different days.",
      fr: "Le site n’annonce une tendance qu’après des tests sur {trendDays} jours différents.",
    },
    limits: {
      en: [
        "You play alone and judge the result yourself: it is not a win rate against real opponents.",
        "The site publishes no win rate for a card, a commander or a player.",
      ],
      fr: [
        "Vous jouez seul et jugez vous-même du résultat : ce n’est pas un taux de victoire contre de vrais adversaires.",
        "Le site ne publie aucun taux de victoire, ni pour une carte, ni pour un commandant, ni pour un joueur.",
      ],
    },
    sources: [
      { kind: "code", file: "src/lib/playtest/analytics.ts" },
      { kind: "code", file: "src/lib/playtest/summary-view.ts" },
    ],
  },
  {
    id: "community-rating",
    name: { en: "Community rating", fr: "Note de la communauté" },
    evidence: "community",
    shownIn: {
      en: "On the page of a public deck, and in the list of a commander’s decks.",
      fr: "Sur la page d’un deck public, et dans la liste des decks d’un commandant.",
    },
    definition: {
      en: "The average of the stars, from 1 to 5, that signed-in players gave the deck.",
      fr: "La moyenne des étoiles, de 1 à 5, que des joueurs connectés ont données au deck.",
    },
    counted: {
      en: "The stars received, added up. A player gives one rating per deck and can change it; nobody rates their own deck.",
      fr: "Le total des étoiles reçues. Un joueur donne une seule note par deck et peut la changer ; personne ne note son propre deck.",
    },
    outOf: { en: "The number of ratings.", fr: "Le nombre de notes." },
    threshold: {
      en: "“{highBadge}” takes at least {highCount} ratings and an average of {highAverage} or more. “{lowBadge}” takes at least {lowCount} ratings and an average below {lowAverage}.",
      fr: "« {highBadge} » demande au moins {highCount} notes et une moyenne de {highAverage} ou plus. « {lowBadge} » demande au moins {lowCount} notes et une moyenne inférieure à {lowAverage}.",
    },
    limits: {
      en: [
        "Players choose what they rate: with few ratings, the average says little.",
        "A rating is an opinion on the deck, not a measure of its power.",
      ],
      fr: [
        "Les joueurs choisissent ce qu’ils notent : avec peu de notes, la moyenne dit peu de chose.",
        "Une note est un avis sur le deck, pas une mesure de sa puissance.",
      ],
    },
    sources: [
      { kind: "code", file: "src/lib/ratings/ratings.ts" },
      { kind: "code", file: "src/lib/community/deck-rating-use-cases.ts" },
    ],
  },
];
