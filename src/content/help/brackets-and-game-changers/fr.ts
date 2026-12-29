/**
 * Brackets and Game Changers, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/brackets-and-game-changers/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { fact, link, term, text, ui } from "@/lib/help/rich-text";

export const fr: ArticleText = {
  title: "Les brackets et les Game Changers",
  summary:
    "À quoi sert un bracket en Commander, ce qu’est un Game Changer, et comment ce site estime le bracket de votre deck.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "what-a-bracket-is",
      title: "Ce qu’est un bracket",
      blocks: [
        {
          kind: "paragraph",
          text: text`Un ${term("bracket", "bracket")}, ou catégorie, dit pour quel genre de partie de Commander un deck est construit. C’est Wizards qui les définit : ${fact("bracketNames")} (noms traduits par nous).`,
        },
        {
          kind: "paragraph",
          text: text`Annoncez votre bracket avant la partie et demandez celui des autres. Cela aide tout le monde à vouloir le même genre de partie. Ce n’est pas une règle du jeu.`,
        },
      ],
    },
    {
      id: "what-a-game-changer-is",
      title: "Ce qu’est un Game Changer",
      blocks: [
        {
          kind: "paragraph",
          text: text`Un ${term("game-changer", "Game Changer")}, ou carte à impact, est une carte qui peut bouleverser une partie de Commander. Wizards en tient la liste. Un deck en admet : ${fact("gameChangerLimits")}.`,
        },
        {
          kind: "paragraph",
          text: text`Certaines donnent du mana rapide permanent, et celles-là ont aussi leur propre limite.`,
        },
        {
          kind: "paragraph",
          text: text`Un Game Changer n’est pas une carte bannie. Ce site montre ${link("/rules/game-changers", "les deux listes")}, et ${link("/rules/changes", "ce qui y a changé")} à chaque annonce.`,
        },
      ],
    },
    {
      id: "what-else-counts",
      title: "Ce qui compte aussi",
      blocks: [
        {
          kind: "paragraph",
          text: text`Voici les autres limites de Wizards, dans son texte du ${fact("bracketsDate")} :`,
        },
        {
          kind: "list",
          items: [
            text`${term("two-card-combo", "Les combos à deux cartes")} : en ${fact("comboFreeBrackets")}, un deck n’est pas construit pour en faire.`,
            text`${term("mass-land-denial", "Le refus de terrains massif")} : aucun en ${fact("landDenialFreeBrackets")}.`,
            text`${term("extra-turns", "Les tours supplémentaires")} : en ${fact("oneExtraTurnBrackets")}, un deck n’est pas construit pour en prendre plus d’un.`,
          ],
        },
      ],
    },
    {
      id: "how-we-estimate",
      title: "Comment ce site estime votre deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`Ouvrez un deck Commander dans l’éditeur : ses statistiques montrent un bracket estimé. Appuyez sur ${ui("deck.bracketAudit.open")} pour voir les cartes qui l’expliquent.`,
        },
        {
          kind: "paragraph",
          text: text`Cette estimation est la nôtre, pas celle de Wizards. Elle lit votre liste : elle ne sait ni comment vous jouez, ni ce que votre table accepte. ${link("/methods#bracket-estimate", "Notre méthode")} dit ce qu’elle compte et ce qui lui échappe.`,
        },
      ],
    },
    {
      id: "choose-your-bracket",
      title: "Choisir votre bracket vous-même",
      blocks: [
        {
          kind: "list",
          items: [
            text`${ui("builder.details.targetBracket")} : le bracket que vous visez. Le site vous prévient quand l’estimation le dépasse.`,
            text`${ui("deck.bracket.override")} : le bracket que vous choisissez remplace l’estimation. La croix, ${ui("deck.bracket.resetToCalculated")}, l’annule.`,
          ],
        },
      ],
    },
  ],
};
