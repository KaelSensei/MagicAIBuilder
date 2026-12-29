/**
 * Exporting a deck, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/export-a-deck/en
 */
import type { ExportTarget } from "@/lib/deck/exports/contract";
import type { ArticleText, Entry } from "@/lib/help/article";
import { term, text, ui, type RichText } from "@/lib/help/rich-text";

/** One entry per export the dialog offers, in its order: a new one does not compile without its entry (I-64 1.7). */
const DESTINATIONS: Readonly<Record<ExportTarget, Entry<RichText>>> = {
  moxfield: {
    name: "Moxfield",
    text: text`Every part of the deck.`,
  },
  arena: {
    name: "MTG Arena",
    text: text`Without the Considering cards. A deck with a commander also leaves its sideboard out.`,
  },
  mtgo: {
    name: "MTGO",
    text: text`A .dek file, without the Considering cards.`,
  },
  cockatrice: {
    name: "Cockatrice",
    text: text`A .cod file, with your commander in the main deck. Tick a box to add the Considering cards or the deck’s description.`,
  },
  xmage: {
    name: "XMage",
    text: text`A .dck file to download, without the Considering cards. A deck with a commander also leaves its sideboard out.`,
  },
  forge: {
    name: "Forge",
    text: text`A .dck file, without the Considering cards.`,
  },
  tts: {
    name: "Tabletop Simulator",
    text: text`A file to download and put in the game’s Saved Objects folder. Tick a box to add the sideboard or the Considering cards.`,
  },
  tabletext: {
    name: "TableCommander",
    text: text`Without the Considering cards. Tick a box to add the sideboard.`,
  },
  tappedout: {
    name: "TappedOut",
    text: text`Without the companion, the sideboard and the Considering cards.`,
  },
  archidekt: {
    name: "Archidekt",
    text: text`Every part of the deck except the companion.`,
  },
  goldfish: {
    name: "MTGGoldfish",
    text: text`Without the companion, the sideboard and the Considering cards.`,
  },
  edhrec: {
    name: "EDHREC",
    text: text`For decks with a commander. Without the companion, the sideboard and the Considering cards.`,
  },
  plaintext: {
    name: "Plain text",
    text: text`Every part of the deck, with your notes on the cards. Our own import reads it back.`,
  },
};

export const en: ArticleText = {
  title: "Export a deck",
  summary:
    "Copy your list for another site, download a file for a game program, or print your deck.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "copy-or-download",
      title: "Copy or download the list",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Open your deck and press ${ui("builder.actionLabels.export")}. On a phone, the button shows only its icon.`,
            text`Find the site or the program you want.`,
            text`Copy the list, or download the file. Files for XMage and Tabletop Simulator can only be downloaded.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`You do not need an account. A deck that has other builds exports its main build.`,
        },
      ],
    },
    {
      id: "what-each-one-holds",
      title: "What each one holds",
      blocks: [
        {
          kind: "paragraph",
          text: text`Not every site has a place for ${term("considering", "Considering")} cards, a sideboard or a companion. The export window names each card that is left out or moved, before you copy.`,
        },
        { kind: "entries", entries: Object.values(DESTINATIONS) },
        {
          kind: "paragraph",
          text: text`For the programs to play online, the window also says when we have not tested our file in the program itself.`,
        },
      ],
    },
    {
      id: "someone-else-s-deck",
      title: "Export someone else’s deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`Press ${ui("deck.export.open")} on the page of a public deck or of a deck shared by link. A share link does not say which printings the deck uses, so the files that need them are not offered there. The window names them.`,
        },
      ],
    },
    {
      id: "print-your-deck",
      title: "Print your deck",
      blocks: [
        {
          kind: "list",
          items: [
            text`${ui("deck.export.registrationSheet.print")} gives a sheet to fill in for an event.`,
            text`${ui("deck.export.proxySheets")} opens pages of card pictures, ready to print, in a new window. Your browser may ask you to allow it.`,
            text`${ui("deck.export.spokenText.download")} saves a page that is easy to listen to: a heading for each card, and mana costs in words.`,
          ],
        },
      ],
    },
  ],
};
