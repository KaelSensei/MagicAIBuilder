/**
 * Importing a deck, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/import-a-deck/en
 */
import type { ArticleText, Entry } from "@/lib/help/article";
import { fact, text, ui, type RichText } from "@/lib/help/rich-text";
import type { DecklistFileFormat } from "@/lib/import/decklist-files";
import type { ImportSource } from "@/lib/import/url-import";
import { DECKLIST_SAMPLE } from "./decklist-sample";

/** One entry per kind of file the import reads: a new kind does not compile without one (I-64 1.7). */
const FILES: Readonly<Record<DecklistFileFormat, Entry<RichText>>> = {
  text: {
    name: "Text (.txt)",
    text: text`The same lines as a pasted list.`,
  },
  dek: { name: "MTGO (.dek)", text: text`A deck saved by Magic Online.` },
  csv: {
    name: "Table (.csv)",
    text: text`One column for the name, such as Name, and one for the copies, such as Quantity.`,
  },
};

/** One entry per site the import knows, the blocked ones included (I-64 1.7). */
const SITES: Readonly<Record<ImportSource, Entry<RichText>>> = {
  archidekt: {
    name: "Archidekt",
    text: text`Paste the address of the deck’s page.`,
  },
  mtgdecks: {
    name: "MTGDecks",
    text: text`Paste the address of the deck’s page.`,
  },
  mtgtop8: {
    name: "MTGTop8",
    text: text`Paste the address of the deck, not only of its event.`,
  },
  edhrec: {
    name: "EDHREC",
    text: text`Paste a commander’s address. You get cards EDHREC lists for that commander, not a player’s deck.`,
  },
  aetherhub: {
    name: "AetherHub",
    text: text`Only an address of its deck builder works, one that starts with aetherhub.com/Deck/Builder and holds the cards.`,
  },
  moxfield: {
    name: "Moxfield",
    text: text`Moxfield may refuse our request. Then open the deck there, copy its list with Export, and paste it under ${ui("deck.import.tabText")}.`,
  },
  tappedout: {
    name: "TappedOut",
    text: text`TappedOut blocks this kind of request. Copy the list from the deck’s page and paste it under ${ui("deck.import.tabText")}.`,
  },
};

export const en: ArticleText = {
  title: "Import a deck",
  summary:
    "Bring in a deck from a pasted list, from a file, or from its address on another site.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "open-the-import",
      title: "Open the import",
      blocks: [
        {
          kind: "paragraph",
          text: text`Press ${ui("common.nav.import")} at the top of the page. On a small screen, it is in the menu. With a deck open in the builder, the cards join that deck. From any other page, they go into a new deck.`,
        },
        {
          kind: "paragraph",
          text: text`No account? Press ${ui("landing.start.import")} on the home page. The deck then stays in your browser.`,
        },
      ],
    },
    {
      id: "paste-a-list",
      title: "Paste a list",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Under ${ui("deck.import.tabText")}, paste your list: one card per line, the number of copies first.`,
            text`Press ${ui("deck.import.previewDecklist")} and read what was found.`,
            text`Press ${ui("deck.import.url.confirmImport")}. Until then, nothing changes in your decks.`,
          ],
        },
        { kind: "sample", lines: DECKLIST_SAMPLE },
        {
          kind: "paragraph",
          text: text`Write Commander on a line of its own, then your commander below it. Companion, Sideboard and Considering work the same way. A line can also name a printing, like Sol Ring above: the set code in parentheses, then the collector number.`,
        },
      ],
    },
    {
      id: "import-a-file",
      title: "Import a file",
      blocks: [
        {
          kind: "paragraph",
          text: text`Press ${ui("deck.import.file.choose")}. Your browser reads the file; it is not sent to us. You can choose up to ${fact("maxFiles")} files of ${fact("maxFileMegabytes")} MB each, for ${fact("maxLines")} lines in all.`,
        },
        { kind: "entries", entries: Object.values(FILES) },
      ],
    },
    {
      id: "import-from-another-site",
      title: "Import from another site",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Make sure that the deck is public on its site.`,
            text`Choose ${ui("deck.import.tabUrl")}, paste the deck’s address and press ${ui("deck.import.import")}.`,
            text`Read the preview, then press ${ui("deck.import.url.confirmImport")}.`,
          ],
        },
        { kind: "entries", entries: Object.values(SITES) },
      ],
    },
    {
      id: "a-card-is-missing",
      title: "A card is missing",
      blocks: [
        {
          kind: "paragraph",
          text: text`The import names the lines it did not find. In a pasted list, it may offer a card with a close name: press it to take it. With the site in French, a pasted list can also use French card names.`,
        },
      ],
    },
  ],
};
