/**
 * Choosing a card's printing, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/choose-a-printing/en
 */
import type { ArticleText } from "@/lib/help/article";
import { link, term, text, ui, type RichText } from "@/lib/help/rich-text";
import type { PrintingOrder } from "@/lib/printing/printing-rule";

/** One line per order a rule can have: a new order does not compile without one. */
const ORDERS: Readonly<Record<PrintingOrder["kind"], RichText>> = {
  newest: text`the newest printing;`,
  oldest: text`the original printing;`,
  cheapest: text`the cheapest printing, in US dollars;`,
  bling: text`a special version, such as a borderless or full-art card;`,
  frame: text`a frame you prefer, such as the old one.`,
};

export const en: ArticleText = {
  title: "Choose which printing of a card you use",
  summary:
    "Change the printing of one card, pin the one you always want, or save a rule that chooses for the cards you add.",
  checkedOn: "2026-12-28",
  sections: [
    {
      id: "change-one-card",
      title: "Change one card",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Open your deck. Where the cards are pictures, press the card. In the list, press the picture button on its row; on a phone, first press the arrow at the end of the row.`,
            text`Compare the ${term("printing", "printings")}: each one shows its set, its number and its price. The ones you own come first, and ${ui("card.ownedPrintingsOnly")} hides the others.`,
            text`Press the one you want. The number of copies and your note stay.`,
          ],
        },
      ],
    },
    {
      id: "save-a-rule",
      title: "Save a rule",
      blocks: [
        {
          kind: "paragraph",
          text: text`A rule saves you from choosing each time. It belongs to your account, so sign in first. Open ${link("/settings/printings", "your printing rule")}, or press ${ui("settings.printings.open")} on the ${ui("auth.userMenu.account")} page. Then say what you want first:`,
        },
        { kind: "list", items: Object.values(ORDERS) },
        {
          kind: "paragraph",
          text: text`You can leave out Universes Beyond, Secret Lair, The List and promos. A card printed nowhere else still gets a printing. Tick ${ui("settings.printings.fields.ownedFirst")} to use your own copies, then press ${ui("settings.printings.save")}.`,
        },
      ],
    },
    {
      id: "what-the-rule-does",
      title: "What the rule does",
      blocks: [
        {
          kind: "list",
          items: [
            text`Once saved, it chooses the printing of a card you add by its name alone.`,
            text`It does not replace a printing that you chose, or that a list names, unless you ask the import to use your rule for every card.`,
            text`When you choose a printing for a deck, ${ui("card.printing.rulePick")} marks the one it would take.`,
            text`One deck can follow a rule of its own instead: open it and press ${ui("deck.ownPrintingRule.title")}, under its price in the statistics.`,
            text`The cards the AI proposes follow it too. The price shown is that of the printing you get, and you are told when it is over your limit per card or has no known price.`,
            text`It does not touch the cards already in your decks.`,
          ],
        },
      ],
    },
    {
      id: "pin-a-printing",
      title: "Pin a printing",
      blocks: [
        {
          kind: "list",
          items: [
            text`When you choose a printing for a deck, press ${ui("card.printing.pin")} under the one you want. You then get it each time you add this card to a deck by its name alone.`,
            text`A pin goes before your rule and before the copies you own. It works without a rule, and it needs an account.`,
            text`It does not touch the cards already in your decks.`,
            text`Your pins are listed on ${link("/settings/printings", "the page of your rule")}, under ${ui("settings.printings.pins.heading")}. Press ${ui("settings.printings.pins.remove")} beside one to remove it.`,
          ],
        },
      ],
    },
    {
      id: "apply-it-to-a-deck",
      title: "Apply it to a deck you have",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Open the deck and press ${ui("deck.printingRule.title")}, under its price in the statistics.`,
            text`Read the list of changes and untick the cards you want to keep as they are.`,
            text`Confirm. To go back, press ${ui("deck.printingRule.undo.button")}.`,
          ],
        },
      ],
    },
  ],
};
