/**
 * Brackets and Game Changers, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/brackets-and-game-changers/en
 */
import type { ArticleText } from "@/lib/help/article";
import { fact, link, term, text, ui } from "@/lib/help/rich-text";

export const en: ArticleText = {
  title: "Brackets and Game Changers",
  summary:
    "What a Commander bracket is for, what a Game Changer is, and how this site estimates your deck’s bracket.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "what-a-bracket-is",
      title: "What a bracket is",
      blocks: [
        {
          kind: "paragraph",
          text: text`A ${term("bracket", "bracket")} says what kind of Commander game a deck is built for. Wizards defines them: ${fact("bracketNames")}.`,
        },
        {
          kind: "paragraph",
          text: text`Say your bracket before the game and ask for the others. It helps everyone want the same kind of game. It is not a rule of play.`,
        },
      ],
    },
    {
      id: "what-a-game-changer-is",
      title: "What a Game Changer is",
      blocks: [
        {
          kind: "paragraph",
          text: text`A ${term("game-changer", "Game Changer")} is a card that can dramatically warp a Commander game. Wizards keeps the list. A deck may hold ${fact("gameChangerLimits")}.`,
        },
        {
          kind: "paragraph",
          text: text`Some of them are permanent fast mana, and those also have a limit of their own.`,
        },
        {
          kind: "paragraph",
          text: text`A Game Changer is not a banned card. This site shows ${link("/rules/game-changers", "both lists")}, and ${link("/rules/changes", "what changed in them")} at each announcement.`,
        },
      ],
    },
    {
      id: "what-else-counts",
      title: "What else counts",
      blocks: [
        {
          kind: "paragraph",
          text: text`These are Wizards’ other limits, in its text of ${fact("bracketsDate")}:`,
        },
        {
          kind: "list",
          items: [
            text`${term("two-card-combo", "Two-card combos")}: in ${fact("comboFreeBrackets")}, a deck is not built to make one.`,
            text`${term("mass-land-denial", "Mass land denial")}: none in ${fact("landDenialFreeBrackets")}.`,
            text`${term("extra-turns", "Extra turns")}: in ${fact("oneExtraTurnBrackets")}, a deck is not built to take more than one.`,
          ],
        },
      ],
    },
    {
      id: "how-we-estimate",
      title: "How this site estimates your deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`Open a Commander deck in the builder: its statistics show an estimated bracket. Press ${ui("deck.bracketAudit.open")} to see the cards behind it.`,
        },
        {
          kind: "paragraph",
          text: text`The estimate is ours, not Wizards’. It reads your list, so it does not know how you play or what your table accepts. ${link("/methods#bracket-estimate", "Our method")} says what it counts and what it misses.`,
        },
      ],
    },
    {
      id: "choose-your-bracket",
      title: "Choose your bracket yourself",
      blocks: [
        {
          kind: "list",
          items: [
            text`${ui("builder.details.targetBracket")} is the bracket you aim for. The site then tells you when the estimate goes above it.`,
            text`${ui("deck.bracket.override")} replaces the estimate with the bracket you pick. The cross, ${ui("deck.bracket.resetToCalculated")}, undoes it.`,
          ],
        },
      ],
    },
  ],
};
