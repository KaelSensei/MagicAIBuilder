/**
 * The cards a player owns, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/cards-you-own/en
 */
import type { ArticleText } from "@/lib/help/article";
import { term, text, ui } from "@/lib/help/rich-text";

export const en: ArticleText = {
  title: "The cards you own",
  summary:
    "List your cards once, then see in each deck which ones you have and which ones are missing.",
  checkedOn: "2026-12-29",
  sections: [
    {
      id: "add-your-cards",
      title: "Add your cards",
      blocks: [
        {
          kind: "paragraph",
          text: text`The collection is part of your account, so sign in first.`,
        },
        {
          kind: "steps",
          items: [
            text`Open ${ui("common.nav.collection")} and press ${ui("collection.dialog.trigger")}.`,
            text`Search for the card and choose it.`,
            text`Set the number of copies, their condition and whether they are foil, then press ${ui("collection.dialog.submit")}.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`In the builder, when the search results are pictures, ${ui("collection.quickAdd.own")} on a card adds one copy that is not foil.`,
        },
      ],
    },
    {
      id: "import-your-collection",
      title: "Import your collection",
      blocks: [
        {
          kind: "steps",
          items: [
            text`In the app that holds your collection, export it as a CSV file. We recognize the files of ManaBox, Moxfield, Archidekt and Deckbox.`,
            text`Open ${ui("common.nav.collection")}, press ${ui("collection.import.trigger")} and choose the file.`,
            text`Check what each column holds. A file from another app works too, once you have said what its columns are.`,
            text`Read the preview, choose ${ui("collection.import.preview.mode.replace")} or ${ui("collection.import.preview.mode.add")}, then confirm. Nothing is saved before that.`,
          ],
        },
      ],
    },
    {
      id: "what-counts-as-owned",
      title: "What counts as owned",
      blocks: [
        {
          kind: "list",
          items: [
            text`In a deck, only the same ${term("printing", "printing")} counts, foil or not. If you own the card from another set, the deck still says that this one is ${term("missing", "missing")}.`,
            text`A copy counts even when another of your decks uses it. The deck then says how many of your copies are free.`,
            text`In the search filters, ${ui("search.filters.collectionOnly")} takes a card in any printing you own.`,
          ],
        },
      ],
    },
    {
      id: "read-your-deck",
      title: "Read it in your deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`In the list view of a deck, a card says ${ui("collection.ownership.owned")} when you have every copy it needs, or ${ui("collection.ownership.buy")} when you do not. Basic lands say nothing. ${ui("builder.collectionToggle.label")}, in the display options of the deck, hides these words or shows them again.`,
        },
      ],
    },
    {
      id: "find-what-is-missing",
      title: "Find what is missing",
      blocks: [
        {
          kind: "paragraph",
          text: text`Beside the deck, ${ui("collection.deckPanel.title")} counts the copies you own and the ones you miss. On a phone, press ${ui("builder.phoneToolbar.more")}, then ${ui("builder.phoneToolbar.statistics")}. The commander and the main deck count. Basic lands, the sideboard and the cards you are considering do not.`,
        },
        {
          kind: "list",
          items: [
            text`The shopping list there names each missing card. ${ui("deck.buyList.proxyNow")} and ${ui("deck.buyList.buyLater")} set a card aside without adding it to your collection.`,
            text`${ui("collection.deckPanel.markAllOwned")} adds every missing copy to your collection.`,
            text`For all your decks at once, open ${ui("common.nav.collection")} and read ${ui("collection.acquisitionPlan.title")}.`,
          ],
        },
      ],
    },
    {
      id: "keep-a-wanted-list",
      title: "Keep a list of the cards you want",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Open ${ui("common.nav.collection")}, then ${ui("collection.wanted.title")}, and press ${ui("collection.wanted.add")}.`,
            text`Search for the card and choose it. Say how many copies you want, how much you want it, and which printing, finish, language and condition will do.`,
            text`Press ${ui("collection.wanted.form.add")}.`,
          ],
        },
        {
          kind: "list",
          items: [
            text`When you choose the printing of a card, ${ui("card.printing.want.action")} puts that exact printing on the list.`,
            text`To add many cards at once, press ${ui("collection.wanted.paste.open")}: one card per line, 200 lines at a time. You see what will be added, and which lines could not be read, before anything is saved.`,
            text`${ui("collection.wanted.fill.open")} looks for the cards your decks need and you do not own. You choose the decks and the cards before anything is saved. Do it again later to bring those cards up to date: a card you added or edited yourself is never changed.`,
            text`${ui("collection.wanted.export.open")} gives the whole list as text. The text keeps the cards, the copies, the exact printings, and foil or etched foil, but not the language, the condition or the other choices.`,
            text`The first card is the one you added last. Move the cards into the order you like. A card removed by mistake comes back with ${ui("collection.wanted.undo")}, until you remove another one or leave the page.`,
            text`Nobody else can see this list, unless you press ${ui("collection.wanted.giftLink.open")} and turn on a link. Whoever has the link sees the cards open to gifts, never your name. You can replace the link or turn it off: the old one stops working at once.`,
            text`People who have your link can reserve a card without an account, so that you do not get it twice. While you are signed in, we never tell you what is reserved. If the link reached the wrong people, replace it, then press ${ui("collection.wanted.giftLink.clear")}.`,
          ],
        },
      ],
    },
  ],
};
