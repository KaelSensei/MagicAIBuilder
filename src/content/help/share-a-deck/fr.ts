/**
 * Sharing a deck, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/share-a-deck/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { text, ui } from "@/lib/help/rich-text";

export const fr: ArticleText = {
  title: "Partager un deck",
  summary:
    "Envoyez un lien aux personnes de votre choix, ou rendez votre deck public pour tout le monde.",
  checkedOn: "2026-12-28",
  sections: [
    {
      id: "send-a-link",
      title: "Envoyer un lien",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Ouvrez votre deck dans l’éditeur et appuyez sur ${ui("deck.share.share")}.`,
            text`Appuyez sur l’interrupteur à côté de ${ui("deck.share.noLink")}.`,
            text`À côté du lien, appuyez sur ${ui("deck.share.copyLink")}, puis envoyez-le.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Toute personne qui a le lien peut lire le deck, sans compte, même si le deck est privé. Elle ne peut pas le modifier. Nous demandons aux moteurs de recherche d’ignorer ce lien.`,
        },
      ],
    },
    {
      id: "stop-a-link",
      title: "Arrêter un lien",
      blocks: [
        {
          kind: "paragraph",
          text: text`Appuyez de nouveau sur ${ui("deck.share.share")}, puis sur l’interrupteur à côté de ${ui("deck.share.linkActive")}. Le lien cesse aussitôt de fonctionner. Si vous partagez le deck plus tard, il reçoit un nouveau lien.`,
        },
      ],
    },
    {
      id: "make-a-deck-public",
      title: "Rendre un deck public",
      blocks: [
        {
          kind: "paragraph",
          text: text`Dans l’éditeur, appuyez sur l’interrupteur qui indique ${ui("deck.visibility.private")}. Sur un téléphone ou une tablette, il est dans ${ui("builder.actionLabels.moreActions")}. Une fois actionné, l’interrupteur indique ${ui("deck.visibility.public")}. Tout le monde peut lire le deck sur sa propre page. Il rejoint aussi les decks publics de son commandant et, dès que vous avez un nom d’utilisateur, votre profil.`,
        },
        {
          kind: "paragraph",
          text: text`Appuyez de nouveau sur l’interrupteur pour rendre le deck privé. Le lien de partage est un réglage à part : un deck privé reste lisible par son lien tant que vous n’avez pas désactivé ce lien.`,
        },
      ],
    },
    {
      id: "show-a-build",
      title: "Montrer une configuration avec le deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`Les configurations d’un deck sont privées : vous seul les voyez, même quand le deck est public. Dans l’éditeur, appuyez sur le nom de la configuration au-dessus des cartes pour ouvrir ${ui("builder.builds.dialog.title")}, puis cochez ${ui("builder.builds.dialog.shown")} à côté de la configuration.`,
        },
        {
          kind: "paragraph",
          text: text`Les visiteurs de la page publique et toute personne qui a le lien de partage peuvent alors choisir cette configuration et lire son nom, ses cartes et ce qu’elle change. Les changements que vous devez encore vérifier restent privés. Décochez la case et la configuration disparaît aussitôt des deux pages. Les autres sites qui montrent votre deck, votre profil et la recherche ne montrent que la configuration principale.`,
        },
      ],
    },
    {
      id: "show-a-deck-on-another-site",
      title: "Montrer un deck sur un autre site",
      blocks: [
        {
          kind: "paragraph",
          text: text`Appuyez sur ${ui("deck.share.share")}, puis sur ${ui("deck.embed.openDeck")}. Appuyez sur ${ui("deck.embed.copy")} et collez le code dans votre page. Le deck doit être public.`,
        },
      ],
    },
    {
      id: "without-an-account",
      title: "Sans compte",
      blocks: [
        {
          kind: "paragraph",
          text: text`Un deck invité n’existe que dans votre navigateur : il n’a pas de lien et ne peut pas être public. Connectez-vous et enregistrez-le d’abord dans votre compte.`,
        },
      ],
    },
  ],
};
