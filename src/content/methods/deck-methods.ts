/**
 * How the figures read from a deck's list are computed (I-34 requirement 6.1).
 * How to add or change one: `methods.ts`.
 *
 * @module content/methods/deck-methods
 */
import { BRACKETS } from "@/content/glossary/sources";
import type { Method } from "@/lib/methods/method";
import {
  COMMANDER_SPELLBOOK,
  glossaryTerm,
  KARSTEN_COMMANDER,
  KARSTEN_LAND_COUNT,
  KARSTEN_SOURCES,
} from "./sources";

export const DECK_METHODS: readonly Method[] = [
  {
    // I-77 slice 9 adds the accuracy report here; the anchor is reserved for it.
    id: "bracket-estimate",
    name: { en: "Estimated bracket", fr: "Bracket estimé" },
    evidence: "computed",
    shownIn: {
      en: "On a deck, under “{auditPanel}”, which lists every card behind the estimate.",
      fr: "Sur un deck, dans « {auditPanel} », qui nomme chaque carte à l’origine de l’estimation.",
    },
    definition: {
      en: "The higher of two brackets. The first is the lowest one whose official limits allow your list. The second is our own reading: the average of {bracketTerms} scores, for ramp, card draw, removal, win speed and average mana value. Our reading never goes above Bracket {heuristicCeiling}.",
      fr: "Le plus élevé de deux brackets. Le premier est le plus bas dont les limites officielles admettent votre liste. Le second est notre propre lecture : la moyenne de {bracketTerms} notes, pour l’accélération de mana, la pioche, les réponses, la vitesse de victoire et la valeur de mana moyenne. Notre lecture ne dépasse jamais le bracket {heuristicCeiling}.",
    },
    counted: {
      en: "For the official limits: Game Changers, permanent fast mana, two-card combos and mass land denial. Scryfall marks the Game Changers and Commander Spellbook lists the combos. The other cards are sorted by our reading of their text; you can move a card to another category.",
      fr: "Pour les limites officielles : les Game Changers, le mana rapide permanent, les combos à deux cartes et le refus de terrains massif. Scryfall signale les Game Changers et Commander Spellbook recense les combos. Les autres cartes sont classées d’après notre lecture de leur texte ; vous pouvez changer une carte de catégorie.",
    },
    threshold: {
      en: "Below {heuristicMinimum} cards, only the official limits count. When the combos could not be checked, the estimate says so.",
      fr: "En dessous de {heuristicMinimum} cartes, seules les limites officielles comptent. Quand les combos n’ont pas pu être vérifiés, l’estimation le dit.",
    },
    limits: {
      en: [
        "We have not measured how often this estimate is right. The result will be published here.",
        "The {bracketTerms} scores and their bounds are ours, not Wizards’.",
        "A list does not show how you play, what your table accepts, or whether you mean to chain extra turns. Combos of three cards or more are not counted.",
      ],
      fr: [
        "Nous n’avons pas encore mesuré à quelle fréquence cette estimation est juste. Le résultat sera publié ici.",
        "Les {bracketTerms} notes et leurs seuils sont les nôtres, pas ceux de Wizards.",
        "Une liste ne dit ni comment vous jouez, ni ce que votre table accepte, ni si vous comptez enchaîner les tours supplémentaires. Les combos de trois cartes ou plus ne sont pas comptés.",
      ],
    },
    sources: [
      BRACKETS,
      COMMANDER_SPELLBOOK,
      glossaryTerm("bracket", { en: "bracket", fr: "bracket" }),
      {
        kind: "code",
        file: "src/lib/deck/explain-bracket.ts",
        initiative: "I-77",
      },
      { kind: "code", file: "src/lib/deck/bracket-terms.ts" },
    ],
  },
  {
    id: "average-mana-value",
    name: { en: "Average mana value", fr: "Valeur de mana moyenne" },
    evidence: "computed",
    shownIn: {
      en: "In a deck’s statistics and above its mana curve.",
      fr: "Dans les statistiques d’un deck et au-dessus de sa courbe de mana.",
    },
    definition: {
      en: "What a card of your main deck costs on average, lands left out.",
      fr: "Ce que coûte en moyenne une carte de votre deck principal, terrains exclus.",
    },
    counted: {
      en: "The mana values of those cards added up, once per copy.",
      fr: "Le total des valeurs de mana de ces cartes, chaque exemplaire comptant une fois.",
    },
    outOf: {
      en: "The number of those cards, once per copy.",
      fr: "Le nombre de ces cartes, chaque exemplaire comptant une fois.",
    },
    threshold: {
      en: "Without any such card, the average reads zero.",
      fr: "Sans aucune carte de ce genre, la moyenne affiche zéro.",
    },
    limits: {
      en: [
        "Your commander is left out: it starts in the command zone, so you never draw it from your library.",
        "A card filed under lands is left out, even if it is also a spell.",
      ],
      fr: [
        "Votre commandant n’est pas compté : il commence dans la zone de commandement, vous ne le piochez donc pas dans votre bibliothèque.",
        "Une carte rangée parmi les terrains n’est pas comptée, même si elle est aussi un sort.",
      ],
    },
    sources: [
      { kind: "rule", rule: "202.3" },
      { kind: "rule", rule: "903.6" },
      { kind: "code", file: "src/lib/deck/average-mana-value.ts" },
    ],
  },
  {
    id: "mana-base",
    name: {
      en: "Lands and color sources to aim for",
      fr: "Terrains et sources de couleur à viser",
    },
    evidence: "computed",
    shownIn: {
      en: "On a Commander deck, in “{manaBasePanel}”.",
      fr: "Sur un deck Commander, dans « {manaBasePanel} ».",
    },
    definition: {
      en: "The number of lands comes from Frank Karsten’s formula: {landBase} + {landPerAverage} × average mana value − {landPerCheap} × cheap ramp and card draw. The sources of each color come from his table, for the most demanding spell of that color.",
      fr: "Le nombre de terrains vient de la formule de Frank Karsten : {landBase} + {landPerAverage} × valeur de mana moyenne − {landPerCheap} × cartes d’accélération et de pioche bon marché. Les sources de chaque couleur viennent de son tableau, pour le sort le plus exigeant de cette couleur.",
    },
    counted: {
      en: "“Cheap” means a mana value of {cheapManaValue} or less, for a card that adds mana, searches for a land or draws cards.",
      fr: "« Bon marché » veut dire une valeur de mana de {cheapManaValue} ou moins, pour une carte qui ajoute du mana, cherche un terrain ou pioche.",
    },
    threshold: {
      en: "Commander decks only. A cost missing from Karsten’s table sets no target.",
      fr: "Decks Commander seulement. Un coût absent du tableau de Karsten ne fixe pas de cible.",
    },
    limits: {
      en: [
        "Karsten calls his formula an imprecise estimate. He fitted it to winning decks of 60 cards, then scaled it to 99.",
        "He also says that his model is not useful for cEDH.",
        "The panel shows other published counts beside it, such as The Command Zone’s {commandZoneLands} lands, and does not choose between them.",
      ],
      fr: [
        "Karsten présente sa formule comme une estimation imprécise. Il l’a ajustée sur des decks gagnants de 60 cartes, puis mise à l’échelle de 99 cartes.",
        "Il précise aussi que son modèle n’est pas utile en cEDH.",
        "Le panneau montre à côté d’autres nombres publiés, comme les {commandZoneLands} terrains de The Command Zone, et ne tranche pas entre eux.",
      ],
    },
    sources: [
      KARSTEN_LAND_COUNT,
      KARSTEN_SOURCES,
      KARSTEN_COMMANDER,
      {
        kind: "code",
        file: "src/lib/deck/mana-base-check.ts",
        initiative: "I-58",
      },
      { kind: "code", file: "src/lib/deck/mana-base-tables.ts" },
    ],
  },
  {
    id: "deck-price",
    name: { en: "Deck price", fr: "Prix du deck" },
    evidence: "data",
    shownIn: {
      en: "In a deck’s statistics.",
      fr: "Dans les statistiques d’un deck.",
    },
    definition: {
      en: "The prices Scryfall gives for your printings, added up: one total in US dollars, one in euros. Under them, “{totalsPanel}” reads Scryfall’s prices again when you ask.",
      fr: "La somme des prix que Scryfall donne pour vos éditions : un total en dollars américains, un autre en euros. Dessous, « {totalsPanel} » relit les prix de Scryfall à votre demande.",
    },
    counted: {
      en: "The non-foil price of each card times its copies: commander and main deck, without the sideboard or Considering.",
      fr: "Le prix non foil de chaque carte, multiplié par ses exemplaires : commandant et deck principal, sans la réserve ni À considérer.",
    },
    threshold: {
      en: "A card without a price is never counted as free: the site says how many have none, in each currency. When no card has a price in a currency, there is no total in it.",
      fr: "Une carte sans prix n’est jamais comptée comme gratuite : le site dit combien n’en ont pas, dans chaque devise. Si aucune carte n’a de prix dans une devise, il n’y a pas de total dans cette devise.",
    },
    limits: {
      en: [
        "It is an indication, not an offer: a seller may ask more or less.",
        "Both totals use the prices saved with your cards, which may have moved since.",
        "Euros are Scryfall’s own euro prices, never dollars converted. A card saved before the site kept euros has none until you change its printing.",
      ],
      fr: [
        "C’est une indication, pas une offre : un vendeur peut demander plus ou moins.",
        "Les deux totaux utilisent les prix enregistrés avec vos cartes, qui ont pu changer depuis.",
        "Les euros sont les prix en euros de Scryfall, jamais des dollars convertis. Une carte enregistrée avant que le site garde les euros n’en a pas tant que vous ne changez pas son édition.",
      ],
    },
    sources: [
      {
        kind: "web",
        url: "https://scryfall.com/docs/api/cards",
        label: {
          en: "Scryfall: card data",
          fr: "Scryfall : données des cartes",
        },
      },
      glossaryTerm("printing", { en: "printing", fr: "édition" }),
      { kind: "code", file: "src/hooks/useDeckPrice.ts", initiative: "I-32" },
      {
        kind: "code",
        file: "src/lib/deck/scryfall-totals.ts",
        initiative: "I-96",
      },
    ],
  },
];
