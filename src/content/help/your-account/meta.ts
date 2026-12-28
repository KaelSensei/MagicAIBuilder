/**
 * What the article on accounts rests on. How to change it: `../articles.ts`.
 *
 * It says how the site works, and nothing of the law: the privacy page and the
 * terms wait for the owner (I-30 requirement 7.2).
 *
 * @module content/help/your-account/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

const USER_MENU = "src/components/auth/UserMenu.tsx";
const PASSWORD_FORM = "src/components/settings/security/ChangePasswordForm.tsx";
const SESSIONS = "src/components/settings/security/SessionsSection.tsx";
const TWO_STEP = "src/components/settings/security/two-step/TwoStepSection.tsx";

export const YOUR_ACCOUNT: HelpArticle = {
  slug: "your-account",
  area: "account",
  initiative: "I-61",
  labels: {
    "auth.google.continueWith": {
      file: "src/components/auth/GoogleSignInButton.tsx",
      en: "Continue with Google",
      fr: "Continuer avec Google",
    },
    "auth.userMenu.signOut": {
      file: USER_MENU,
      en: "Sign Out",
      fr: "Se déconnecter",
    },
    "auth.userMenu.account": { file: USER_MENU, en: "Account", fr: "Compte" },
    "settings.security.open": {
      file: "src/components/settings/SettingsLinkCard.tsx",
      en: "Open security settings",
      fr: "Ouvrir les réglages de sécurité",
    },
    "settings.security.password.change": {
      file: "src/components/settings/security/PasswordSection.tsx",
      en: "Change my password",
      fr: "Changer mon mot de passe",
    },
    "settings.security.password.endOthers": {
      file: PASSWORD_FORM,
      en: "Sign out all my other devices",
      fr: "Déconnecter tous mes autres appareils",
    },
    "settings.security.password.save": {
      file: PASSWORD_FORM,
      en: "Save the new password",
      fr: "Enregistrer le nouveau mot de passe",
    },
    "settings.security.passkeys.add": {
      file: "src/components/settings/security/PasskeysSection.tsx",
      en: "Add a passkey",
      fr: "Ajouter une clé d’accès",
    },
    "auth.passkey.signIn": {
      file: "src/components/auth/PasskeySignInButton.tsx",
      en: "Sign in with a passkey",
      fr: "Se connecter avec une clé d’accès",
    },
    "settings.security.twoStep.turnOn": {
      file: TWO_STEP,
      en: "Turn on two-step sign-in",
      fr: "Activer la connexion en deux étapes",
    },
    "settings.security.twoStep.setup.confirm": {
      file: "src/components/settings/security/two-step/TwoStepSetup.tsx",
      en: "Turn on",
      fr: "Activer",
    },
    "settings.security.twoStep.turnOff": {
      file: TWO_STEP,
      en: "Turn off",
      fr: "Désactiver",
    },
    "settings.security.google.link": {
      file: "src/components/settings/security/GoogleSection.tsx",
      en: "Link a Google account",
      fr: "Lier un compte Google",
    },
    "settings.security.sessions.end": {
      file: SESSIONS,
      en: "Sign out",
      fr: "Déconnecter",
    },
    "settings.security.sessions.endOthers": {
      file: SESSIONS,
      en: "Sign out everywhere else",
      fr: "Déconnecter tous les autres appareils",
    },
    "settings.account.data.button": {
      file: "src/components/settings/AccountDataSection.tsx",
      en: "Download my data",
      fr: "Télécharger mes données",
    },
    "settings.account.deletion.button": {
      file: "src/components/settings/AccountDeletionSection.tsx",
      en: "Delete my account",
      fr: "Supprimer mon compte",
    },
  },
  related: ["troubleshooting", "getting-started"],
  sources: [
    {
      kind: "code",
      file: "src/lib/auth/session-registry/session-lifetime.ts",
      initiative: "I-61",
    },
    {
      kind: "code",
      file: "src/lib/auth/password-policy.ts",
      initiative: "I-61",
    },
    {
      kind: "code",
      file: "src/lib/auth/two-step/manage-two-step.ts",
      initiative: "I-61",
    },
    { kind: "code", file: "src/app/api/user/export/route.ts" },
    {
      kind: "code",
      file: "src/lib/account-deletion/delete-account.ts",
      initiative: "I-38",
    },
  ],
  texts: { en, fr },
};
