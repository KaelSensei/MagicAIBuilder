/** What version 0.3.0 brought since 0.2.0: what a player notices, not all of it. */
import type { Release } from "@/lib/whats-new/release-note";

export const RELEASE_0_3_0: Release = {
  version: "0.3.0",
  releasedOn: "2026-12-26",
  notes: [
    {
      kind: "new",
      text: {
        en: "Try the site without an account: open a sample Commander deck in one press, start your own or import a list.",
        fr: "Essayez le site sans compte : ouvrez un deck Commander d’exemple en un geste, commencez le vôtre ou importez une liste.",
      },
      link: {
        href: "/",
        label: { en: "Choose a start", fr: "Choisir un départ" },
      },
    },
    {
      kind: "new",
      text: {
        en: "Each precon has its page: read its full list, open it as your own deck and see what you have changed since.",
        fr: "Chaque deck préconstruit a sa page : lisez sa liste, ouvrez-le comme votre deck et voyez ce que vous y avez changé.",
      },
      link: {
        href: "/precons",
        label: { en: "See the precons", fr: "Voir les précons" },
      },
    },
    {
      kind: "new",
      text: {
        en: "You bought a precon? One press adds all its cards to your collection, and another takes them back.",
        fr: "Vous avez acheté un précon ? Un geste ajoute toutes ses cartes à votre collection, un autre les retire.",
      },
    },
    {
      kind: "new",
      text: {
        en: "“Why?” explains a warning beside your deck: colour identity, banned cards, brackets, Game Changers.",
        fr: "« Pourquoi ? » explique un avertissement à côté de votre deck : identité de couleur, cartes bannies, brackets, Game Changers.",
      },
    },
    {
      kind: "new",
      text: {
        en: "A glossary tells what the words of Commander and of the site mean.",
        fr: "Un glossaire explique les mots du Commander et ceux du site.",
      },
      link: {
        href: "/help/glossary",
        label: { en: "Open the glossary", fr: "Ouvrir le glossaire" },
      },
    },
    {
      kind: "new",
      text: {
        en: "Show a public deck in an article on your own site or blog.",
        fr: "Montrez un deck public dans un article de votre site ou de votre blog.",
      },
    },
    {
      kind: "new",
      text: {
        en: "In your account settings, choose the username of your public page, or delete your account.",
        fr: "Dans les réglages du compte, choisissez le nom d’utilisateur de votre page publique, ou supprimez votre compte.",
      },
      link: {
        href: "/settings/account",
        label: { en: "Open my settings", fr: "Ouvrir mes réglages" },
      },
    },
    {
      kind: "improved",
      text: {
        en: "If the site stops answering, your last change stays on screen and is saved as soon as it answers again.",
        fr: "Si le site ne répond plus, votre dernière modification reste à l’écran et s’enregistre dès qu’il répond de nouveau.",
      },
    },
    {
      kind: "improved",
      text: {
        en: "On a phone, one bar holds search, quick add and undo, and buttons are the size of a thumb.",
        fr: "Sur téléphone, une seule barre réunit la recherche, l’ajout rapide et l’annulation, et les boutons sont à la taille du pouce.",
      },
    },
    {
      kind: "improved",
      text: {
        en: "Warnings and results have an icon and a word, not only a colour, and stay readable in both themes.",
        fr: "Les avertissements et les résultats ont une icône et un mot, pas seulement une couleur, et restent lisibles dans les deux thèmes.",
      },
    },
    {
      kind: "fixed",
      text: {
        en: "Importing a list creates a deck only once you confirm, and reads French headings such as “Terrains”.",
        fr: "Importer une liste ne crée un deck qu’une fois l’import confirmé, et reconnaît les titres français comme « Terrains ».",
      },
    },
    {
      kind: "fixed",
      text: {
        en: "Undo restores the previous commander.",
        fr: "Annuler rétablit le commandant précédent.",
      },
    },
  ],
};
