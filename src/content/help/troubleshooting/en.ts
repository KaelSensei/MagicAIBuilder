/**
 * When something goes wrong, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/troubleshooting/en
 */
import type { ArticleText } from "@/lib/help/article";
import { link, text, ui } from "@/lib/help/rich-text";

export const en: ArticleText = {
  title: "When something goes wrong",
  summary:
    "What to do when a deck does not save, a card is not found, or you cannot sign in, and how to tell us.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "saving-is-paused",
      title: "Your changes are not saved",
      blocks: [
        {
          kind: "paragraph",
          text: text`If the builder says ${ui("deck.savingPause.title")}, keep the page open. Your changes are still on it, and the site sends them again by itself. Press ${ui("deck.savingPause.retry")} to send them at once. If you close the page first, you may lose them.`,
        },
      ],
    },
    {
      id: "undo-a-change",
      title: "You changed the wrong card",
      blocks: [
        {
          kind: "paragraph",
          text: text`In the builder, press Ctrl+Z (⌘Z on a Mac). On a phone, press ${ui("builder.phoneToolbar.undo")} at the bottom of the screen.`,
        },
      ],
    },
    {
      id: "a-deck-is-missing",
      title: "A deck is missing",
      blocks: [
        {
          kind: "list",
          items: [
            text`You made it without an account: it is only in the browser where you made it. It is not on another device, and it goes away if you clear the data of that browser. We have no copy.`,
            text`Your list of decks says that it is incomplete, or did not load: press ${ui("deck.home.retry")}. Your decks are not lost.`,
          ],
        },
      ],
    },
    {
      id: "a-card-is-not-found",
      title: "The search does not find a card",
      blocks: [
        {
          kind: "list",
          items: [
            text`A filter may hide it: press ${ui("search.clearFilters")} under the message.`,
            text`It may be outside your commander’s colors: press ${ui("search.identityScope.widen")}.`,
            text`If the search is unavailable, wait a moment and try again. Card data comes from Scryfall, a separate site.`,
          ],
        },
      ],
    },
    {
      id: "you-cannot-sign-in",
      title: "You cannot sign in",
      blocks: [
        {
          kind: "list",
          items: [
            text`You created your account with a password: use your email address and that password. Google opens it only if you linked it in your security settings.`,
            text`You created it with Google: use Google. That account has no password here.`,
            text`The site asks for a code and refuses every one: check that your phone sets its time by itself. Without your phone, use a recovery code or a passkey. If you have none of them, nobody can open the account, not even us.`,
            text`You forgot your password: the site cannot reset it. If you are still signed in on another device, download your data there from the ${ui("auth.userMenu.account")} page.`,
          ],
        },
      ],
    },
    {
      id: "a-copy-or-a-print-is-blocked",
      title: "Copying or printing does nothing",
      blocks: [
        {
          kind: "paragraph",
          text: text`Your browser may refuse to copy: download the file instead. Pages of proxies open in a new window, so allow pop-ups for this site.`,
        },
      ],
    },
    {
      id: "tell-us",
      title: "Tell us",
      blocks: [
        {
          kind: "paragraph",
          text: text`${link("/report-problem", "Report the problem")}. You do not need an account, and you see everything that will be sent. If you are signed in, you can follow your report and read our answer: on the ${ui("auth.userMenu.account")} page, press ${ui("problemReport.mine.open")}.`,
        },
      ],
    },
  ],
};
