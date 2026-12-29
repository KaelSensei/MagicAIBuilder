/**
 * When something goes wrong, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/troubleshooting/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { link, text, ui } from "@/lib/help/rich-text";

export const fr: ArticleText = {
  title: "Quand quelque chose ne va pas",
  summary:
    "Que faire si un deck ne s’enregistre pas, si une carte est introuvable ou si vous ne pouvez pas vous connecter.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "saving-is-paused",
      title: "Vos modifications ne s’enregistrent pas",
      blocks: [
        {
          kind: "paragraph",
          text: text`Si l’éditeur indique ${ui("deck.savingPause.title")}, gardez la page ouverte. Vos modifications y sont encore, et le site les renvoie tout seul. Appuyez sur ${ui("deck.savingPause.retry")} pour les renvoyer tout de suite. Si vous fermez la page avant, vous risquez de les perdre.`,
        },
      ],
    },
    {
      id: "undo-a-change",
      title: "Vous avez modifié la mauvaise carte",
      blocks: [
        {
          kind: "paragraph",
          text: text`Dans l’éditeur, appuyez sur Ctrl+Z (⌘Z sur un Mac). Sur un téléphone, appuyez sur ${ui("builder.phoneToolbar.undo")} en bas de l’écran.`,
        },
      ],
    },
    {
      id: "a-deck-is-missing",
      title: "Un deck a disparu",
      blocks: [
        {
          kind: "list",
          items: [
            text`Vous l’avez créé sans compte : il n’est que dans le navigateur où vous l’avez créé. Il n’est pas sur un autre appareil, et il disparaît si vous effacez les données de ce navigateur. Nous n’en avons pas de copie.`,
            text`La liste de vos decks se dit incomplète, ou ne s’est pas chargée : appuyez sur ${ui("deck.home.retry")}. Vos decks ne sont pas perdus.`,
          ],
        },
      ],
    },
    {
      id: "a-card-is-not-found",
      title: "La recherche ne trouve pas une carte",
      blocks: [
        {
          kind: "list",
          items: [
            text`Un filtre la cache peut-être : appuyez sur ${ui("search.clearFilters")} sous le message.`,
            text`Elle est peut-être hors des couleurs de votre commandant : appuyez sur ${ui("search.identityScope.widen")}.`,
            text`Si la recherche est indisponible, attendez un instant et réessayez. Les données des cartes viennent de Scryfall, un autre site.`,
          ],
        },
      ],
    },
    {
      id: "you-cannot-sign-in",
      title: "Vous ne pouvez pas vous connecter",
      blocks: [
        {
          kind: "list",
          items: [
            text`Vous avez créé votre compte avec un mot de passe : utilisez votre adresse e-mail et ce mot de passe. Google ne l’ouvre que si vous l’avez lié dans vos réglages de sécurité.`,
            text`Vous l’avez créé avec Google : utilisez Google. Ce compte n’a pas de mot de passe ici.`,
            text`Le site demande un code et les refuse tous : vérifiez que votre téléphone règle son heure tout seul. Sans votre téléphone, utilisez un code de secours ou une clé d’accès. Si vous n’avez rien de tout cela, personne ne peut ouvrir le compte, pas même nous.`,
            text`Vous avez oublié votre mot de passe : le site ne peut pas le réinitialiser. Si vous êtes encore connecté sur un autre appareil, téléchargez-y vos données depuis la page ${ui("auth.userMenu.account")}.`,
          ],
        },
      ],
    },
    {
      id: "a-copy-or-a-print-is-blocked",
      title: "Copier ou imprimer ne fait rien",
      blocks: [
        {
          kind: "paragraph",
          text: text`Votre navigateur refuse peut-être de copier : téléchargez plutôt le fichier. Les planches de proxys s’ouvrent dans une nouvelle fenêtre : autorisez les pop-ups pour ce site.`,
        },
      ],
    },
    {
      id: "tell-us",
      title: "Nous le dire",
      blocks: [
        {
          kind: "paragraph",
          text: text`${link("/report-problem", "Signalez le problème")}. Vous n’avez pas besoin de compte, et vous voyez tout ce qui sera envoyé. Si vous êtes connecté, vous pouvez suivre votre rapport et lire notre réponse : dans la page ${ui("auth.userMenu.account")}, appuyez sur ${ui("problemReport.mine.open")}.`,
        },
      ],
    },
  ],
};
