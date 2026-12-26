/**
 * The glossary's words for what this site does and shows (I-64 requirement 2.3).
 * How to add or change one: `terms.ts`.
 *
 * @module content/glossary/product-terms
 */
import type { GlossaryTerm } from "@/lib/glossary/term";
import { EDHREC_FAQ, methodOf } from "./sources";

export const PRODUCT_TERMS: readonly GlossaryTerm[] = [
  {
    id: "owned",
    name: { en: "Owned", fr: "Possédée" },
    aliases: { en: ["owned copy"], fr: ["possédé", "exemplaire possédé"] },
    short: {
      en: "In a deck’s list and collection panel, a copy your collection holds in that exact printing, foil or not. It counts even if another of your decks uses it. “Only cards I own” in search, and deck completion, accept any printing.",
      fr: "Dans la liste et le panneau de collection d’un deck, un exemplaire que votre collection a dans cette édition précise, foil ou non. Il compte même si un autre de vos decks l’utilise. « Seulement mes cartes », dans la recherche, et la complétion d’un deck acceptent toute édition.",
    },
    basis: "product",
    sources: [
      {
        kind: "code",
        file: "src/lib/collection/shopping-list.ts",
        initiative: "I-16",
      },
      { kind: "code", file: "src/lib/collection/owned-oracle-names.ts" },
    ],
  },
  {
    id: "proxy",
    name: { en: "Proxy", fr: "Proxy" },
    aliases: {
      en: ["proxies", "proxy sheet"],
      fr: ["proxys", "proxies", "planche de proxys"],
    },
    short: {
      en: "A stand-in you print to try a card you do not own. This site prints sheets of them. Choosing “Proxy now” in a deck’s shopping list takes the card off what to buy now; it does not make it owned.",
      fr: "Un substitut que vous imprimez pour essayer une carte sans la posséder. Le site en imprime des planches. « Proxy maintenant », dans la liste d’achats d’un deck, retire la carte des achats du moment ; elle n’est pas possédée pour autant.",
    },
    basis: "product",
    sources: [
      { kind: "code", file: "src/lib/deck/proxy.ts" },
      {
        kind: "code",
        file: "src/lib/collection/acquisition-plan.ts",
        initiative: "I-16",
      },
    ],
  },
  {
    id: "missing",
    name: { en: "Missing", fr: "Manquante" },
    aliases: { en: ["to buy"], fr: ["manquant", "à acheter"] },
    short: {
      en: "A copy your deck needs and your collection does not hold in that exact printing. The commander and the main deck count; basic lands, the sideboard and Considering do not.",
      fr: "Un exemplaire dont votre deck a besoin et que votre collection n’a pas dans cette édition précise. Le commandant et le deck principal comptent ; les terrains de base, la réserve et À considérer ne comptent pas.",
    },
    basis: "product",
    sources: [
      {
        kind: "code",
        file: "src/lib/collection/shopping-list.ts",
        initiative: "I-16",
      },
    ],
  },
  {
    id: "printing",
    name: { en: "Printing", fr: "Édition (printing)" },
    aliases: { en: ["edition", "version"], fr: ["impression", "version"] },
    short: {
      en: "One version of a card: its set, collector number, art and language. Another printing can change the picture and the price, not how the card plays.",
      fr: "Une version d’une carte : son extension, son numéro de collection, son illustration et sa langue. Une autre édition peut changer l’image et le prix, pas la façon dont la carte se joue.",
    },
    basis: "product",
    sources: [
      { kind: "code", file: "src/lib/scryfall/types.ts", initiative: "I-57" },
      { kind: "rule", rule: "108.1" },
    ],
  },
  {
    id: "snapshot",
    name: { en: "Snapshot", fr: "Snapshot" },
    aliases: { en: ["deck version"], fr: ["instantané", "version du deck"] },
    short: {
      en: "A copy of your deck’s card list, saved under a name in its History. Later changes to the deck leave it as it was, and you can restore it or playtest it.",
      fr: "Une copie de la liste de votre deck, enregistrée sous un nom dans son Historique. Les changements suivants ne la modifient pas, et vous pouvez la restaurer ou la tester.",
    },
    basis: "product",
    sources: [{ kind: "code", file: "src/lib/deck/deck-version.ts" }],
  },
  {
    id: "package",
    name: { en: "Package", fr: "Paquet de cartes" },
    aliases: { en: ["card package"], fr: ["package"] },
    short: {
      en: "A group of cards saved from a deck to use again, such as a mana base, private or public. Adding it to a deck puts its cards in the main deck, except those the preview shows as blocked.",
      fr: "Un groupe de cartes tiré d’un deck pour resservir, comme une base de mana, privé ou public. L’ajouter à un deck met ses cartes dans le deck principal, sauf celles que l’aperçu montre comme bloquées.",
    },
    basis: "product",
    sources: [
      { kind: "code", file: "src/lib/community/card-package-preview.ts" },
    ],
  },
  {
    id: "considering",
    name: { en: "Considering", fr: "À considérer" },
    aliases: { en: ["maybeboard"], fr: ["considering", "maybeboard"] },
    short: {
      en: "A list beside your deck for cards you are still thinking about. They do not count in the deck’s size, price or legality.",
      fr: "Une liste à côté de votre deck pour les cartes auxquelles vous réfléchissez encore. Elles ne comptent ni dans la taille, ni dans le prix, ni dans la légalité du deck.",
    },
    basis: "product",
    sources: [
      { kind: "code", file: "src/lib/deck/played-deck-cards.ts" },
      { kind: "code", file: "src/lib/deck/legality.ts" },
    ],
  },
  {
    id: "inclusion",
    name: { en: "Inclusion", fr: "Inclusion" },
    aliases: { en: ["popularity"], fr: ["popularité"] },
    short: {
      en: "Out of the decks EDHREC knows for your commander that could play a card, the share that do. It is the percentage beside each popular card in Meta Analysis. It says a card is common, not that it is right for you.",
      fr: "Parmi les decks de votre commandant connus d’EDHREC qui pourraient jouer une carte, la part de ceux qui la jouent. C’est le pourcentage affiché dans Analyse Méta. Il dit qu’une carte est courante, pas qu’elle vous convient.",
    },
    basis: "computed",
    sources: [
      EDHREC_FAQ,
      methodOf("inclusion", {
        en: "How this figure is counted",
        fr: "Comment ce chiffre est compté",
      }),
      { kind: "code", file: "src/modules/meta-insights/domain/types.ts" },
    ],
  },
];
