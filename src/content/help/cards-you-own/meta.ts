/**
 * What the article on owned cards rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/cards-you-own/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

const ADD_DIALOG = "src/components/collection/AddToCollectionDialog.tsx";
const BADGE = "src/components/collection/DeckCardOwnershipBadge.tsx";
const DECK_PANEL = "src/components/deck/CollectionStatsPanel.tsx";
const IMPORT_MODES = "src/components/collection/import/ModeChoice.tsx";
const WANTED = "src/components/collection/wanted/";
const SHOPPING_ROW = "src/components/deck/ShoppingListRow.tsx";

export const CARDS_YOU_OWN: HelpArticle = {
  slug: "cards-you-own",
  area: "collection",
  initiative: "I-06",
  labels: {
    "common.nav.collection": {
      file: "src/components/layout/primary-nav.ts",
      en: "Collection",
      fr: "Collection",
    },
    "collection.dialog.trigger": {
      file: ADD_DIALOG,
      en: "Add Card",
      fr: "Ajouter une carte",
    },
    "collection.dialog.submit": {
      file: ADD_DIALOG,
      en: "Add to Collection",
      fr: "Ajouter à la collection",
    },
    "collection.quickAdd.own": {
      file: "src/components/collection/QuickAddCollectionButton.tsx",
      en: "Own",
      fr: "J’ai",
    },
    "collection.import.trigger": {
      file: "src/components/collection/import/CollectionImportButton.tsx",
      en: "Import",
      fr: "Importer",
    },
    "collection.import.preview.mode.replace": {
      file: IMPORT_MODES,
      en: "Use the file’s counts",
      fr: "Prendre les quantités du fichier",
    },
    "collection.import.preview.mode.add": {
      file: IMPORT_MODES,
      en: "Add to what I have",
      fr: "Ajouter à ce que j’ai",
    },
    "collection.ownership.owned": { file: BADGE, en: "Owned", fr: "Possédée" },
    "collection.ownership.buy": { file: BADGE, en: "Buy", fr: "Acheter" },
    "builder.collectionToggle.label": {
      file: "src/components/deck/CollectionBadgesToggle.tsx",
      en: "Collection",
      fr: "Collection",
    },
    "search.filters.collectionOnly": {
      file: "src/components/search/SearchFilters.tsx",
      en: "Only cards I own",
      fr: "Seulement mes cartes",
    },
    "collection.deckPanel.title": {
      file: DECK_PANEL,
      en: "Deck collection",
      fr: "Collection du deck",
    },
    "builder.phoneToolbar.more": {
      file: "src/components/builder/BuilderPhoneToolbar.tsx",
      en: "More",
      fr: "Plus",
    },
    "builder.phoneToolbar.statistics": {
      file: "src/components/builder/BuilderMoreSheet.tsx",
      en: "Statistics",
      fr: "Statistiques",
    },
    "collection.deckPanel.markAllOwned": {
      file: DECK_PANEL,
      en: "Mark all owned",
      fr: "Tout marquer comme possédé",
    },
    "deck.buyList.proxyNow": {
      file: SHOPPING_ROW,
      en: "Proxy now",
      fr: "Proxy maintenant",
    },
    "deck.buyList.buyLater": {
      file: SHOPPING_ROW,
      en: "Later",
      fr: "Plus tard",
    },
    "collection.acquisitionPlan.title": {
      file: "src/components/collection/AcquisitionPlanPanel.tsx",
      en: "Acquisition plan",
      fr: "Plan d’acquisition",
    },
    "collection.wanted.title": {
      file: "src/components/collection/CollectionPageHeader.tsx",
      en: "Wanted list",
      fr: "Cartes recherchées",
    },
    "collection.wanted.add": {
      file: `${WANTED}AddWantedCardDialog.tsx`,
      en: "Add a wanted card",
      fr: "Ajouter une carte recherchée",
    },
    "collection.wanted.form.add": {
      file: `${WANTED}AddWantedCardDialog.tsx`,
      en: "Add to wanted list",
      fr: "Ajouter à ma liste",
    },
    "collection.wanted.paste.open": {
      file: `${WANTED}WantedTextButtons.tsx`,
      en: "Paste a list",
      fr: "Coller une liste",
    },
    "collection.wanted.fill.open": {
      file: `${WANTED}fill/FillFromDecksButton.tsx`,
      en: "Fill from my decks",
      fr: "Remplir depuis mes decks",
    },
    "collection.wanted.export.open": {
      file: `${WANTED}WantedTextButtons.tsx`,
      en: "Copy or download",
      fr: "Copier ou télécharger",
    },
    "collection.wanted.giftLink.clear": {
      file: `${WANTED}gifts/gift-link-steps.tsx`,
      en: "Clear the reservations",
      fr: "Effacer les réservations",
    },
    "collection.wanted.giftLink.open": {
      file: `${WANTED}gifts/GiftLinkButton.tsx`,
      en: "Share for gifts",
      fr: "Partager pour des cadeaux",
    },
    "collection.wanted.undo": {
      file: `${WANTED}RemovedCard.tsx`,
      en: "Undo",
      fr: "Annuler",
    },
    "card.printing.want.action": {
      file: "src/components/card/PrintingTile.tsx",
      en: "I want it",
      fr: "Je la veux",
    },
  },
  related: ["choose-a-printing", "getting-started"],
  sources: [
    {
      kind: "code",
      file: "src/lib/collection/deck-card-ownership.ts",
      initiative: "I-06",
    },
    { kind: "code", file: "src/lib/collection/shopping-list.ts" },
    { kind: "code", file: "src/lib/collection/owned-oracle-names.ts" },
    { kind: "code", file: "src/lib/collection/copy-availability.ts" },
    {
      kind: "code",
      file: "src/lib/collection/wanted/wanted-list.ts",
      initiative: "I-56",
    },
    {
      kind: "code",
      file: "src/lib/collection/wanted/pasted-list.ts",
      initiative: "I-56",
    },
    {
      kind: "code",
      file: "src/lib/collection/wanted/gifts/gift-page.ts",
      initiative: "I-56",
    },
    {
      kind: "code",
      file: "src/lib/collection/wanted/gifts/reservations/gift-reservations.ts",
      initiative: "I-56",
    },
  ],
  texts: { en, fr },
};
