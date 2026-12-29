/**
 * What the article on a first deck rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/getting-started/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

const HOME_BUTTONS = "src/components/landing/StartLink.tsx";
const PHONE_BAR = "src/components/builder/BuilderPhoneToolbar.tsx";

export const GETTING_STARTED: HelpArticle = {
  slug: "getting-started",
  area: "start",
  initiative: "I-39",
  labels: {
    "landing.start.loggedOut": {
      file: HOME_BUTTONS,
      en: "Start a guest deck",
      fr: "Créer un deck invité",
    },
    "landing.start.sample": {
      file: HOME_BUTTONS,
      en: "Open a sample deck",
      fr: "Ouvrir un deck d’exemple",
    },
    "common.nav.newDeck": {
      file: "src/components/layout/HeaderDeckActions.tsx",
      en: "New Deck",
      fr: "Nouveau deck",
    },
    "common.nav.myDecks": {
      file: "src/components/layout/primary-nav.ts",
      en: "My Decks",
      fr: "Mes Decks",
    },
    "deck.home.newDeckFormat": {
      file: "src/components/deck/NewDeckFormatSelect.tsx",
      en: "New deck format",
      fr: "Format du nouveau deck",
    },
    "builder.phoneToolbar.search": {
      file: PHONE_BAR,
      en: "Search",
      fr: "Recherche",
    },
    "builder.searchToggles.commander": {
      file: "src/components/builder/BuilderNameSearchModeBar.tsx",
      en: "Commander",
      fr: "Commandant",
    },
    "search.identityScope.widen": {
      file: "src/components/search/CommanderIdentityChip.tsx",
      en: "Show every color",
      fr: "Voir toutes les couleurs",
    },
    "search.quickAdd.open": {
      file: PHONE_BAR,
      en: "Quick add",
      fr: "Ajout rapide",
    },
    "common.nav.import": {
      file: "src/components/layout/HeaderDeckActions.tsx",
      en: "Import",
      fr: "Importer",
    },
    "builder.actionLabels.playtest": {
      file: "src/app/[locale]/builder/[deckId]/page.tsx",
      en: "Playtest",
      fr: "Tester",
    },
    "builder.guest.createAccount": {
      file: "src/components/builder/GuestDeckNotice.tsx",
      en: "Create account",
      fr: "Créer un compte",
    },
    "deck.guestClaim.accept": {
      file: "src/components/deck/GuestDeckClaimOffer.tsx",
      en: "Save to my account",
      fr: "Enregistrer dans mon compte",
    },
  },
  related: ["import-a-deck", "brackets-and-game-changers", "free-mulligan"],
  sources: [
    { kind: "rule", rule: "903.5a" },
    {
      kind: "code",
      file: "src/components/landing/StartLink.tsx",
      initiative: "I-39",
    },
    { kind: "code", file: "src/lib/deck/legality.ts" },
    { kind: "code", file: "src/hooks/useGuestDeckClaim.ts" },
  ],
  texts: { en, fr },
};
