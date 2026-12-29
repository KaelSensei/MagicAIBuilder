/**
 * Building a first deck, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/getting-started/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { fact, term, text, ui } from "@/lib/help/rich-text";

export const fr: ArticleText = {
  title: "Construire votre premier deck",
  summary:
    "Ouvrez un deck, choisissez un commandant, ajoutez des cartes et gardez votre travail. Vous pouvez commencer sans compte.",
  checkedOn: "2026-12-27",
  sections: [
    {
      id: "open-a-deck",
      title: "Ouvrir un deck",
      blocks: [
        {
          kind: "list",
          items: [
            text`Sans compte, appuyez sur ${ui("landing.start.loggedOut")} sur la page d’accueil.`,
            text`Avec un compte, appuyez sur ${ui("common.nav.newDeck")} en haut de la page. Sur un petit écran, il est dans le menu.`,
            text`Pour voir d’abord un deck terminé, appuyez sur ${ui("landing.start.sample")} sur la page d’accueil. Vous recevez votre propre copie : vous pouvez la modifier.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Le nouveau deck est un deck Commander. Pour un autre format, connectez-vous, ouvrez ${ui("common.nav.myDecks")} et réglez ${ui("deck.home.newDeckFormat")} avant d’y créer le deck.`,
        },
      ],
    },
    {
      id: "choose-a-commander",
      title: "Choisir un commandant",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Sur un téléphone, appuyez sur ${ui("builder.phoneToolbar.search")} en bas de l’écran.`,
            text`Appuyez sur ${ui("builder.searchToggles.commander")} à côté de la recherche.`,
            text`Tapez un nom, puis appuyez sur la carte. Elle devient votre ${term("commander", "commandant")}, et la recherche montre de nouveau les autres cartes.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Ensuite, une recherche par nom reste dans l’${term("color-identity", "identité couleur")} de votre commandant. Appuyez sur ${ui("search.identityScope.widen")} pour voir les autres cartes.`,
        },
      ],
    },
    {
      id: "add-cards",
      title: "Ajouter des cartes",
      blocks: [
        {
          kind: "list",
          items: [
            text`Cherchez une carte et appuyez sur son bouton +. Elle va dans le deck principal.`,
            text`Appuyez sur la carte elle-même pour choisir son édition. Cette édition rejoint alors la partie du deck que vous avez ouverte.`,
            text`Pour beaucoup de cartes à la suite, utilisez ${ui("search.quickAdd.open")} : sur un téléphone, il est en bas de l’écran, et au clavier, Ctrl+K l’ouvre (⌘K sur un Mac).`,
            text`Si vous avez déjà une liste, appuyez sur ${ui("common.nav.import")}.`,
          ],
        },
      ],
    },
    {
      id: "check-and-try",
      title: "Le vérifier et l’essayer",
      blocks: [
        {
          kind: "paragraph",
          text: text`Un deck Commander compte exactement ${fact("commanderDeckSize")} cartes, commandant compris. L’éditeur les compte et signale ce qui enfreint une règle du format. Pour piocher des mains et jouer quelques tours seul, appuyez sur ${ui("builder.actionLabels.playtest")}.`,
        },
      ],
    },
    {
      id: "keep-your-deck",
      title: "Garder votre deck",
      blocks: [
        {
          kind: "paragraph",
          text: text`Si vous êtes connecté, vous n’avez rien à faire : chaque modification est enregistrée dans votre compte.`,
        },
        {
          kind: "paragraph",
          text: text`Sans compte, le deck n’est enregistré que dans ce navigateur. Pour le garder, appuyez sur ${ui("builder.guest.createAccount")} en haut de l’éditeur. Une fois connecté dans le même navigateur, appuyez sur ${ui("deck.guestClaim.accept")}.`,
        },
      ],
    },
  ],
};
