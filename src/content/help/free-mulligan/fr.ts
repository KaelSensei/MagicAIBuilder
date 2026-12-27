/**
 * The free mulligan, in French. How to change it: `../articles.ts`.
 *
 * The rules are CR 103.5, 103.5c and 800.1, read on December 27, 2026 in the edition effective November 6, 2026:
 * https://media.wizards.com/2026/downloads/MagicCompRules%2020261106.txt
 *
 * @module content/help/free-mulligan/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { term, text, ui } from "@/lib/help/rich-text";

export const fr: ArticleText = {
  title: "Quand le premier mulligan est-il gratuit ?",
  summary:
    "Votre premier mulligan est gratuit quand la partie commence à plus de deux joueurs, et dans toute partie de Brawl.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "the-rule",
      title: "La règle",
      blocks: [
        {
          kind: "paragraph",
          text: text`Le premier ${term("free-mulligan", "mulligan est gratuit")} dans une partie qui commence à plus de deux joueurs, et dans toute partie de Brawl (règle 103.5c). Vous mélangez votre main dans votre bibliothèque et piochez sept nouvelles cartes. Vous n’en mettez aucune au-dessous.`,
        },
        {
          kind: "paragraph",
          text: text`Chaque mulligan suivant compte : vous piochez sept cartes, puis vous en mettez une au-dessous de votre bibliothèque par mulligan qui compte. Après un mulligan gratuit, le deuxième coûte une carte et le troisième en coûte deux. C’est le ${term("london-mulligan", "mulligan de Londres")} (règle 103.5).`,
        },
        {
          kind: "paragraph",
          text: text`Nous avons lu ces règles dans les règles complètes en vigueur depuis le 6 novembre 2026.`,
        },
      ],
    },
    {
      id: "in-your-format",
      title: "Dans votre format",
      blocks: [
        {
          kind: "entries",
          entries: [
            {
              name: "Commander, Oathbreaker",
              text: text`Gratuit à partir de trois joueurs. À deux joueurs, le premier mulligan coûte déjà une carte.`,
            },
            {
              name: "Brawl",
              text: text`Toujours gratuit, même à deux joueurs.`,
            },
            {
              name: "Duel Commander",
              text: text`Pas gratuit. La partie se joue à deux, et les règles propres au format citent le mulligan de Londres, sans mulligan gratuit.`,
            },
            {
              name: "Standard, Pioneer, Modern, Legacy, Vintage, Pauper",
              text: text`Pas gratuit dans une partie à deux joueurs.`,
            },
          ],
        },
      ],
    },
    {
      id: "in-the-playtest",
      title: "Quand vous testez un deck",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Ouvrez votre deck et appuyez sur ${ui("builder.actionLabels.playtest")}. Sur un téléphone, le bouton ne montre que son icône.`,
            text`En Commander, en Brawl et en Oathbreaker, décochez ${ui("playtest.start.multiplayer")} si vous jouez contre une seule personne.`,
            text`Appuyez sur ${ui("playtest.start.action")}.`,
            text`Appuyez sur ${ui("playtest.mulligan")} pour une nouvelle main. Le bouton dit si c’est gratuit, ou combien de cartes vont au-dessous. S’il y en a, vous les choisissez, dans l’ordre où elles y vont.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Vous ne pouvez plus faire de mulligan dès qu’une carte a quitté votre main pour la table ou que le premier tour est fini.`,
        },
      ],
    },
    {
      id: "practise",
      title: "S’exercer à choisir",
      blocks: [
        {
          kind: "paragraph",
          text: text`Avec un deck Commander, appuyez sur ${ui("playtest.keepDrill.open")} avant de piocher. Le site distribue des mains de votre deck. Vous gardez ou vous faites un mulligan, puis vous voyez ce que notre guide de construction dit de la même main.`,
        },
      ],
    },
  ],
};
