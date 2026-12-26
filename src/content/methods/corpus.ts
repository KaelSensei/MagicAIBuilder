/**
 * Where the decks and the card data behind the figures come from (I-34
 * requirement 6.4). The site keeps no deck corpus yet: I-29 brings one, and
 * this section then gives its sources, its number of decks and its date.
 *
 * @module content/methods/corpus
 */
import type { Corpus } from "@/lib/methods/method";

export const CORPUS: Corpus = {
  paragraphs: {
    en: [
      "A figure about your deck reads that deck alone.",
      "The site publishes no statistic drawn from its players’ decks: no average deck, no share of decks that play a card. So no deck counts in one, whether a player or the copilot built it.",
      "The day we publish one, this section will give the number of decks, where they come from and the date of the count.",
    ],
    fr: [
      "Un chiffre sur votre deck ne lit que ce deck.",
      "Le site ne publie aucune statistique tirée des decks de ses joueurs : ni deck moyen, ni part des decks qui jouent une carte. Aucun deck n’y compte donc, qu’il soit construit par un joueur ou par le copilote.",
      "Le jour où nous en publierons une, cette section donnera le nombre de decks, leur origine et la date du décompte.",
    ],
  },
  suppliers: [
    {
      name: "Scryfall",
      url: "https://scryfall.com",
      supplies: {
        en: "the text, mana value and prices of the cards, and which ones are Game Changers",
        fr: "le texte, la valeur de mana et les prix des cartes, et lesquelles sont des Game Changers",
      },
    },
    {
      name: "Commander Spellbook",
      url: "https://commanderspellbook.com",
      supplies: { en: "the known combos", fr: "les combos connus" },
    },
    {
      name: "EDHREC",
      url: "https://edhrec.com",
      supplies: {
        en: "the cards most played with a commander",
        fr: "les cartes les plus jouées avec un commandant",
      },
    },
    {
      name: "MTGTop8",
      url: "https://www.mtgtop8.com",
      supplies: {
        en: "recent tournament decks, which we list without drawing a figure from them",
        fr: "des decks de tournoi récents, que nous listons sans en tirer de chiffre",
      },
    },
  ],
};
