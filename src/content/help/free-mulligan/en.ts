/**
 * The free mulligan, in English. How to change it: `../articles.ts`.
 *
 * The rules are CR 103.5, 103.5c and 800.1, read on December 27, 2026 in the edition effective November 6, 2026:
 * https://media.wizards.com/2026/downloads/MagicCompRules%2020261106.txt
 *
 * @module content/help/free-mulligan/en
 */
import type { ArticleText } from "@/lib/help/article";
import { term, text, ui } from "@/lib/help/rich-text";

export const en: ArticleText = {
  title: "When is the first mulligan free?",
  summary:
    "Your first mulligan is free when the game starts with more than two players, and in every Brawl game.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "the-rule",
      title: "The rule",
      blocks: [
        {
          kind: "paragraph",
          text: text`The first ${term("free-mulligan", "mulligan is free")} in a game that starts with more than two players, and in any Brawl game (rule 103.5c). You shuffle your hand into your library and draw seven new cards. You put none of them on the bottom.`,
        },
        {
          kind: "paragraph",
          text: text`Each mulligan after that counts: you draw seven cards, then put one on the bottom of your library for each mulligan that counts. After a free one, your second mulligan costs one card and your third costs two. This is the ${term("london-mulligan", "London mulligan")} (rule 103.5).`,
        },
        {
          kind: "paragraph",
          text: text`We read these rules in the Comprehensive Rules in effect since November 6, 2026.`,
        },
      ],
    },
    {
      id: "in-your-format",
      title: "In your format",
      blocks: [
        {
          kind: "entries",
          entries: [
            {
              name: "Commander, Oathbreaker",
              text: text`Free with three players or more. With two players, the first mulligan already costs one card.`,
            },
            {
              name: "Brawl",
              text: text`Always free, even with two players.`,
            },
            {
              name: "Duel Commander",
              text: text`Not free. The game has two players, and the format’s own rules name the London mulligan and no free one.`,
            },
            {
              name: "Standard, Pioneer, Modern, Legacy, Vintage, Pauper",
              text: text`Not free in a game between two players.`,
            },
          ],
        },
      ],
    },
    {
      id: "in-the-playtest",
      title: "In the playtest",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Open your deck and press ${ui("builder.actionLabels.playtest")}. On a phone, the button shows only its icon.`,
            text`In Commander, Brawl and Oathbreaker, untick ${ui("playtest.start.multiplayer")} if you play against one person.`,
            text`Press ${ui("playtest.start.action")}.`,
            text`Press ${ui("playtest.mulligan")} for a new hand. The button says whether it is free, or how many cards go to the bottom. When some do, you choose them, in the order they go.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`You can no longer mulligan once a card has left your hand for the table or the first turn is over.`,
        },
      ],
    },
    {
      id: "practise",
      title: "Practise the choice",
      blocks: [
        {
          kind: "paragraph",
          text: text`With a Commander deck, press ${ui("playtest.keepDrill.open")} before you draw. The site deals hands from your deck. You keep or you mulligan, then you see what our deckbuilding guide says of the same hand.`,
        },
      ],
    },
  ],
};
