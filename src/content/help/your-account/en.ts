/**
 * The account, in English. How to change it: `../articles.ts`.
 *
 * @module content/help/your-account/en
 */
import type { ArticleText } from "@/lib/help/article";
import { fact, link, text, ui } from "@/lib/help/rich-text";

export const en: ArticleText = {
  title: "Your account",
  summary:
    "Sign in, change your password, add a passkey, turn on two-step sign-in, link Google, see where you are signed in, download your data or delete your account.",
  checkedOn: "2026-12-28",
  sections: [
    {
      id: "create-an-account",
      title: "Create an account",
      blocks: [
        {
          kind: "paragraph",
          text: text`Open ${link("/auth/signup", "the sign-up page")}. Press ${ui("auth.google.continueWith")}, or give a name, an email address and a password of ${fact("minPassword")} to ${fact("maxPassword")} characters. A few words in a row work well. A password known from a public leak is refused.`,
        },
        {
          kind: "paragraph",
          text: text`Come back the same way each time. An account made with a password opens with Google only once you have linked them.`,
        },
      ],
    },
    {
      id: "how-long-you-stay-signed-in",
      title: "How long you stay signed in",
      blocks: [
        {
          kind: "paragraph",
          text: text`Until you press ${ui("auth.userMenu.signOut")} in your account menu, behind your picture at the top of the page. On a small screen, it is in the main menu.`,
        },
        {
          kind: "paragraph",
          text: text`You must also sign in again after ${fact("idleSessionDays")} days without using the site, and in any case ${fact("longestSessionDays")} days after you signed in.`,
        },
      ],
    },
    {
      id: "choose-a-username",
      title: "Choose a username",
      blocks: [
        {
          kind: "paragraph",
          text: text`In your account menu, press ${ui("auth.userMenu.account")}. A username has ${fact("minUsername")} to ${fact("maxUsername")} characters: letters without accents, digits, hyphens and underscores. It gives you a public page that lists your public decks. If you change it, links to the old page stop working.`,
        },
      ],
    },
    {
      id: "change-your-password",
      title: "Change your password",
      blocks: [
        {
          kind: "steps",
          items: [
            text`On the ${ui("auth.userMenu.account")} page, press ${ui("settings.security.open")}.`,
            text`Press ${ui("settings.security.password.change")}, then type the current password and the new one.`,
            text`${ui("settings.security.password.endOthers")} is ticked. Untick it to stay signed in everywhere.`,
            text`Press ${ui("settings.security.password.save")}.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`If the password you sign in with is known from a public leak, the site asks you to change it before you go on. Your decks and settings stay as they are.`,
        },
        {
          kind: "paragraph",
          text: text`Your API keys keep working after the change. If you sign in with Google, your account here has no password to change.`,
        },
      ],
    },
    {
      id: "sign-in-with-a-passkey",
      title: "Sign in with a passkey",
      blocks: [
        {
          kind: "paragraph",
          text: text`A passkey opens your account with your fingerprint, your face or the code of your device, instead of a password. On ${link("/settings/security", "the security page")}, press ${ui("settings.security.passkeys.add")} and follow your browser. The site may first ask you to prove again that it is you.`,
        },
        {
          kind: "paragraph",
          text: text`Then press ${ui("auth.passkey.signIn")} on the sign-in page. If you lose a device, remove its passkey on the security page: that also signs out your other devices, unless you untick the box. The only way into an account cannot be removed.`,
        },
      ],
    },
    {
      id: "two-step-sign-in",
      title: "Two-step sign-in",
      blocks: [
        {
          kind: "paragraph",
          text: text`After your password or Google, the site can also ask for a 6-digit code from an authenticator app on your phone. A stolen password is then not enough. A passkey does not need this step.`,
        },
        {
          kind: "steps",
          items: [
            text`On ${link("/settings/security", "the security page")}, press ${ui("settings.security.twoStep.turnOn")}. The site may first ask you to prove again that it is you.`,
            text`In your app, scan the QR code or type the key shown under it.`,
            text`Type the code your app shows and press ${ui("settings.security.twoStep.setup.confirm")}. Your other devices are signed out, unless you untick the box.`,
            text`Save the ten recovery codes, away from your phone. They are shown once, and each works once.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`If you lose your phone, sign in with a recovery code, then add your new phone: press ${ui("settings.security.twoStep.turnOff")}, give another code, and turn it on again. The same page says how many codes are left and makes new ones.`,
        },
        {
          kind: "paragraph",
          text: text`If you lose your phone, your recovery codes and your passkeys, nobody can open your account again, not even us.`,
        },
      ],
    },
    {
      id: "link-google",
      title: "Sign in with Google too",
      blocks: [
        {
          kind: "paragraph",
          text: text`On ${link("/settings/security", "the security page")}, press ${ui("settings.security.google.link")} and choose the account on Google’s page. The site may first ask you to prove again that it is you. You have five minutes to come back.`,
        },
        {
          kind: "paragraph",
          text: text`Your account keeps its address, even if the Google account has another one. A Google account opens one account here, and an account here has one Google account. A link cannot be undone yet.`,
        },
      ],
    },
    {
      id: "see-where-you-are-signed-in",
      title: "See where you are signed in",
      blocks: [
        {
          kind: "paragraph",
          text: text`${link("/settings/security", "The security page")} lists each browser where you signed in, with its system, its country and when it was last used. We do not keep your IP address there. Press ${ui("settings.security.sessions.end")} beside a line you do not know, or ${ui("settings.security.sessions.endOthers")}. The site may ask you to prove again that it is you.`,
        },
        {
          kind: "paragraph",
          text: text`The same page shows your sign-ins and your password changes. Each line is deleted after ${fact("securityLogDays")} days.`,
        },
      ],
    },
    {
      id: "download-your-data",
      title: "Download your data",
      blocks: [
        {
          kind: "paragraph",
          text: text`On the ${ui("auth.userMenu.account")} page, press ${ui("settings.account.data.button")}. You get one JSON file with what is tied to your account, such as your decks and your collection. It is free, and you can ask for it once an hour.`,
        },
      ],
    },
    {
      id: "delete-your-account",
      title: "Delete your account",
      blocks: [
        {
          kind: "steps",
          items: [
            text`Download your data first if you want a copy: you cannot do it afterwards.`,
            text`At the bottom of the ${ui("auth.userMenu.account")} page, read what is deleted and what stays.`,
            text`Press ${ui("settings.account.deletion.button")} and confirm with your password, and a code if two-step sign-in is on. If you sign in with Google, sign in with it again just before.`,
          ],
        },
        {
          kind: "paragraph",
          text: text`The deletion takes effect at once, and we cannot undo it. Your decks, their share links and your collection are deleted. The copies that other players made of your decks stay, and so do the decks made without an account in this browser.`,
        },
      ],
    },
  ],
};
