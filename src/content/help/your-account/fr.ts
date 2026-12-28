/**
 * The account, in French. How to change it: `../articles.ts`.
 *
 * @module content/help/your-account/fr
 */
import type { ArticleText } from "@/lib/help/article";
import { fact, link, text, ui } from "@/lib/help/rich-text";

export const fr: ArticleText = {
  title: "Votre compte",
  summary:
    "Connectez-vous, changez votre mot de passe, ajoutez une clé d’accès, liez Google, voyez vos sessions, téléchargez vos données ou supprimez votre compte.",
  checkedOn: "2026-12-28",
  sections: [
    {
      id: "create-an-account",
      title: "Créer un compte",
      blocks: [
        {
          kind: "paragraph",
          text: text`Ouvrez ${link("/auth/signup", "la page d’inscription")}. Appuyez sur ${ui("auth.google.continueWith")}, ou donnez un nom, une adresse e-mail et un mot de passe de ${fact("minPassword")} à ${fact("maxPassword")} caractères. Quelques mots à la suite conviennent bien. Un mot de passe connu d’une fuite publique est refusé.`,
        },
        {
          kind: "paragraph",
          text: text`Revenez chaque fois de la même façon. Un compte créé avec un mot de passe ne s’ouvre avec Google qu’une fois les deux liés.`,
        },
      ],
    },
    {
      id: "how-long-you-stay-signed-in",
      title: "Combien de temps vous restez connecté",
      blocks: [
        {
          kind: "paragraph",
          text: text`Jusqu’à ce que vous appuyiez sur ${ui("auth.userMenu.signOut")} dans le menu de votre compte, derrière votre photo en haut de la page. Sur un petit écran, il est dans le menu principal.`,
        },
        {
          kind: "paragraph",
          text: text`Vous devez aussi vous reconnecter après ${fact("idleSessionDays")} jours sans utiliser le site, et dans tous les cas ${fact("longestSessionDays")} jours après votre connexion.`,
        },
      ],
    },
    {
      id: "choose-a-username",
      title: "Choisir un nom d’utilisateur",
      blocks: [
        {
          kind: "paragraph",
          text: text`Dans le menu de votre compte, appuyez sur ${ui("auth.userMenu.account")}. Un nom d’utilisateur a de ${fact("minUsername")} à ${fact("maxUsername")} caractères : lettres sans accent, chiffres, tirets et tirets bas. Il vous donne une page publique qui liste vos decks publics. Si vous le changez, les liens vers l’ancienne page ne fonctionnent plus.`,
        },
      ],
    },
    {
      id: "change-your-password",
      title: "Changer votre mot de passe",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Dans la page ${ui("auth.userMenu.account")}, appuyez sur ${ui("settings.security.open")}.`,
            text`Appuyez sur ${ui("settings.security.password.change")}, puis tapez le mot de passe actuel et le nouveau.`,
            text`${ui("settings.security.password.endOthers")} est coché. Décochez cette case pour rester connecté partout.`,
            text`Appuyez sur ${ui("settings.security.password.save")}.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`Si le mot de passe avec lequel vous vous connectez est connu d’une fuite publique, le site vous demande de le changer avant de continuer. Vos decks et vos réglages restent tels quels.`,
        },
        {
          kind: "paragraph",
          text: text`Vos clés d’API continuent de fonctionner après le changement. Si vous vous connectez avec Google, votre compte n’a pas de mot de passe à changer ici.`,
        },
      ],
    },
    {
      id: "sign-in-with-a-passkey",
      title: "Se connecter avec une clé d’accès",
      blocks: [
        {
          kind: "paragraph",
          text: text`Une clé d’accès (« passkey ») ouvre votre compte avec votre empreinte, votre visage ou le code de votre appareil, à la place d’un mot de passe. Dans ${link("/settings/security", "la page de sécurité")}, appuyez sur ${ui("settings.security.passkeys.add")} et suivez votre navigateur. Le site peut d’abord vous demander de prouver de nouveau que c’est bien vous.`,
        },
        {
          kind: "paragraph",
          text: text`Appuyez ensuite sur ${ui("auth.passkey.signIn")} dans la page de connexion. Si vous perdez un appareil, supprimez sa clé d’accès dans la page de sécurité : cela déconnecte aussi vos autres appareils, sauf si vous décochez la case. Le seul moyen d’ouvrir un compte ne peut pas être supprimé.`,
        },
      ],
    },
    {
      id: "link-google",
      title: "Se connecter aussi avec Google",
      blocks: [
        {
          kind: "paragraph",
          text: text`Dans ${link("/settings/security", "la page de sécurité")}, appuyez sur ${ui("settings.security.google.link")} et choisissez le compte sur la page de Google. Le site peut d’abord vous demander de prouver de nouveau que c’est bien vous. Vous avez cinq minutes pour revenir.`,
        },
        {
          kind: "paragraph",
          text: text`Votre compte garde son adresse, même si le compte Google en a une autre. Un compte Google ouvre un seul compte ici, et un compte ici n’a qu’un compte Google. Il n’est pas encore possible de défaire ce lien.`,
        },
      ],
    },
    {
      id: "see-where-you-are-signed-in",
      title: "Voir où vous êtes connecté",
      blocks: [
        {
          kind: "paragraph",
          text: text`${link("/settings/security", "La page de sécurité")} liste chaque navigateur où vous vous êtes connecté, avec son système, son pays et sa dernière utilisation. Nous n’y gardons pas votre adresse IP. Appuyez sur ${ui("settings.security.sessions.end")} à côté d’une ligne que vous ne connaissez pas, ou sur ${ui("settings.security.sessions.endOthers")}. Le site peut vous demander de prouver de nouveau que c’est bien vous.`,
        },
        {
          kind: "paragraph",
          text: text`La même page montre vos connexions et vos changements de mot de passe. Chaque ligne est supprimée après ${fact("securityLogDays")} jours.`,
        },
      ],
    },
    {
      id: "download-your-data",
      title: "Télécharger vos données",
      blocks: [
        {
          kind: "paragraph",
          text: text`Dans la page ${ui("auth.userMenu.account")}, appuyez sur ${ui("settings.account.data.button")}. Vous recevez un fichier JSON avec ce qui est lié à votre compte, comme vos decks et votre collection. C’est gratuit, et vous pouvez le demander une fois par heure.`,
        },
      ],
    },
    {
      id: "delete-your-account",
      title: "Supprimer votre compte",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Téléchargez d’abord vos données si vous voulez une copie : ce n’est plus possible ensuite.`,
            text`En bas de la page ${ui("auth.userMenu.account")}, lisez ce qui est supprimé et ce qui reste.`,
            text`Appuyez sur ${ui("settings.account.deletion.button")} et confirmez avec votre mot de passe. Si vous vous connectez avec Google, reconnectez-vous avec Google juste avant.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`La suppression est immédiate, et nous ne pouvons pas l’annuler. Vos decks, leurs liens de partage et votre collection sont supprimés. Les copies que d’autres joueurs ont faites de vos decks restent, tout comme les decks créés sans compte dans ce navigateur.`,
        },
      ],
    },
  ],
};
