/**
 * Building a first deck, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/getting-started/en
 */
import type { ArticleText } from "@/lib/help/article";
import { fact, term, text, ui } from "@/lib/help/rich-text";

export const en: ArticleText = {
  title: "Build your first deck",
  summary:
    "Open a deck, choose a commander, add cards and keep your work. You can start without an account.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "open-a-deck",
      title: "Open a deck",
      blocks: [
        {
          kind: "list",
          items: [
            text`Without an account, press ${ui("landing.start.loggedOut")} on the home page.`,
            text`With an account, press ${ui("common.nav.newDeck")} at the top of the page. On a small screen, it is in the menu.`,
            text`To see a finished deck first, press ${ui("landing.start.sample")} on the home page. You get your own copy, so you can change it.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`The new deck is a Commander deck. For another format, sign in, open ${ui("common.nav.myDecks")} and set ${ui("deck.home.newDeckFormat")} before you create the deck there.`,
        },
      ],
    },
    {
      id: "choose-a-commander",
      title: "Choose a commander",
      blocks: [
        {
          kind: "steps",
          items: [
            text`On a phone, press ${ui("builder.phoneToolbar.search")} at the bottom of the screen.`,
            text`Press ${ui("builder.searchToggles.commander")} beside the search.`,
            text`Type a name, then press the card. It becomes your ${term("commander", "commander")}, and the search shows other cards again.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`From then on, a search by name keeps to the ${term("color-identity", "color identity")} of your commander. Press ${ui("search.identityScope.widen")} to see the other cards.`,
        },
      ],
    },
    {
      id: "add-cards",
      title: "Add cards",
      blocks: [
        {
          kind: "list",
          items: [
            text`Search for a card and press its + button. It goes into the main deck.`,
            text`Press the card itself to choose its printing. That printing is then added to the part of the deck you have open.`,
            text`For many cards in a row, use ${ui("search.quickAdd.open")}: it is at the bottom of the screen on a phone, and Ctrl+K opens it on a keyboard (⌘K on a Mac).`,
            text`If you already have a list, press ${ui("common.nav.import")}.`,
          ],
        },
      ],
    },
    {
      id: "check-and-try",
      title: "Check it and try it",
      blocks: [
        {
          kind: "paragraph",
          text: text`A Commander deck has exactly ${fact("commanderDeckSize")} cards, commander included. The builder counts them and lists what breaks a rule of the format. To draw hands and play a few turns alone, press ${ui("builder.actionLabels.playtest")}.`,
        },
      ],
    },
    {
      id: "keep-your-deck",
      title: "Keep your deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`Signed in, you have nothing to do: each change is saved in your account.`,
        },
        {
          kind: "paragraph",
          text: text`Without an account, the deck is saved in this browser only. To keep it, press ${ui("builder.guest.createAccount")} at the top of the builder. Once you are signed in on the same browser, press ${ui("deck.guestClaim.accept")}.`,
        },
      ],
    },
  ],
};
