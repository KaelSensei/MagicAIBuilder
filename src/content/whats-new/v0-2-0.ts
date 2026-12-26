/** What version 0.2.0 brought since the first one: what a player notices, not all of it. */
import type { Release } from "@/lib/whats-new/release-note";

export const RELEASE_0_2_0: Release = {
  version: "0.2.0",
  releasedOn: "2026-12-25",
  notes: [
    {
      kind: "new",
      text: {
        en: "Bring in a deck you already have: paste its list, or give its link, from Archidekt or MTGTop8 for example.",
        fr: "Reprenez un deck que vous avez déjà : collez sa liste, ou donnez son lien, d’Archidekt ou de MTGTop8 par exemple.",
      },
    },
    {
      kind: "new",
      text: {
        en: "Playtest your deck on your own, turn after turn: undo a move, save the game and resume it later.",
        fr: "Testez votre deck en solo, tour après tour : annulez un coup, sauvegardez la partie et reprenez-la plus tard.",
      },
    },
    {
      kind: "new",
      text: {
        en: "See how often your deck starts well: its statistics can simulate the first turns of 10,000 games.",
        fr: "Voyez si votre deck démarre bien : ses statistiques peuvent simuler les premiers tours de 10 000 parties.",
      },
    },
    {
      kind: "new",
      text: {
        en: "Import your card collection from a CSV file, then sort it or show a single set.",
        fr: "Importez votre collection de cartes depuis un fichier CSV, puis triez-la ou affichez une seule extension.",
      },
      link: {
        href: "/collection",
        label: { en: "Open my collection", fr: "Ouvrir ma collection" },
      },
    },
    {
      kind: "new",
      text: {
        en: "Complete a Commander deck with cards you own: you choose from the suggestions, one card at a time or all at once.",
        fr: "Complétez un deck Commander avec les cartes que vous possédez : choisissez parmi les propositions, une à une ou toutes ensemble.",
      },
      link: {
        href: "/decks",
        label: { en: "Open my decks", fr: "Ouvrir mes decks" },
      },
    },
    {
      kind: "new",
      text: {
        en: "With an account, save a deck on your device and read it without a connection for up to seven days.",
        fr: "Avec un compte, enregistrez un deck sur votre appareil et lisez-le sans connexion pendant sept jours au plus.",
      },
    },
    {
      kind: "new",
      text: {
        en: "Duel Commander is a format of its own, with its banned cards and its 20 life.",
        fr: "Le Duel Commander est un format à part entière, avec ses cartes bannies et ses 20 points de vie.",
      },
    },
    {
      kind: "improved",
      text: {
        en: "Brackets follow Wizards’ text of December 14, 2026, and a page lists the Game Changers and the banned cards.",
        fr: "Les brackets suivent le texte de Wizards du 14 décembre 2026, et une page liste les Game Changers et les cartes bannies.",
      },
      link: {
        href: "/rules/game-changers",
        label: { en: "See the lists", fr: "Voir les listes" },
      },
    },
    {
      kind: "improved",
      text: {
        en: "Show your deck the way you like: list, images, stacks, text or table.",
        fr: "Affichez votre deck comme vous l’aimez : liste, images, piles, texte ou tableau.",
      },
    },
    {
      kind: "improved",
      text: {
        en: "On a phone, the editor opens on your deck, and pages and dialogs fit the screen.",
        fr: "Sur téléphone, l’éditeur s’ouvre sur votre deck, et les pages et les fenêtres tiennent dans l’écran.",
      },
    },
    {
      kind: "fixed",
      text: {
        en: "Undo also restores the number of copies of a card you have just changed.",
        fr: "Annuler rétablit aussi le nombre d’exemplaires d’une carte que vous venez de changer.",
      },
    },
    {
      kind: "fixed",
      text: {
        en: "Saving a deck without an account no longer empties it when the browser refuses to store it.",
        fr: "Sauvegarder un deck sans compte ne le vide plus quand le navigateur refuse de l’enregistrer.",
      },
    },
  ],
};
