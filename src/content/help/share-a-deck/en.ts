/**
 * Sharing a deck, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/share-a-deck/en
 */
import type { ArticleText } from "@/lib/help/article";
import { text, ui } from "@/lib/help/rich-text";

export const en: ArticleText = {
  title: "Share a deck",
  summary:
    "Send a link to the people you choose, or make your deck public for everyone.",
  checkedOn: "2026-12-28",
  sections: [
    {
      id: "send-a-link",
      title: "Send a link",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Open your deck in the builder and press ${ui("deck.share.share")}.`,
            text`Press the switch beside ${ui("deck.share.noLink")}.`,
            text`Beside the link, press ${ui("deck.share.copyLink")}, then send it.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Anyone who has the link can read the deck, without an account, even if the deck is private. They cannot change it. We ask search engines to leave the link out.`,
        },
      ],
    },
    {
      id: "stop-a-link",
      title: "Stop a link",
      blocks: [
        {
          kind: "paragraph",
          text: text`Press ${ui("deck.share.share")} again, then the switch beside ${ui("deck.share.linkActive")}. The link stops working at once. If you share the deck again later, it gets a new link.`,
        },
      ],
    },
    {
      id: "make-a-deck-public",
      title: "Make a deck public",
      blocks: [
        {
          kind: "paragraph",
          text: text`In the builder, press the switch that says ${ui("deck.visibility.private")}. On a phone or a tablet, it is under ${ui("builder.actionLabels.moreActions")}. Once pressed, the switch says ${ui("deck.visibility.public")}. Everyone can read the deck on its own page. It also joins the public decks of its commander and, once you have a username, your profile.`,
        },
        {
          kind: "paragraph",
          text: text`Press the switch again to make the deck private. The share link is a separate switch: a private deck stays readable by link until you turn the link off.`,
        },
      ],
    },
    {
      id: "show-a-build",
      title: "Show a build with the deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`The builds of a deck are private: only you see them, even when the deck is public. In the builder, press the name of the build above the cards to open ${ui("builder.builds.dialog.title")}, then tick ${ui("builder.builds.dialog.shown")} beside the build.`,
        },
        {
          kind: "paragraph",
          text: text`Visitors of the public page and anyone who has the share link can then choose that build and read its name, its cards and what it changes. The changes you still have to review stay private. Untick the box and the build is gone from both pages at once. The other sites that show your deck, your profile and the search show the main build only.`,
        },
      ],
    },
    {
      id: "show-a-deck-on-another-site",
      title: "Show a deck on another site",
      blocks: [
        {
          kind: "paragraph",
          text: text`Press ${ui("deck.share.share")}, then ${ui("deck.embed.openDeck")}. Press ${ui("deck.embed.copy")} and paste the code into your page. The deck must be public.`,
        },
      ],
    },
    {
      id: "without-an-account",
      title: "Without an account",
      blocks: [
        {
          kind: "paragraph",
          text: text`A guest deck lives in your browser only, so it has no link and cannot be public. Sign in and save it to your account first.`,
        },
      ],
    },
  ],
};
