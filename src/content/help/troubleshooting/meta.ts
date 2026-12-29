/**
 * What the article on problems rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/troubleshooting/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

export const TROUBLESHOOTING: HelpArticle = {
  slug: "troubleshooting",
  area: "troubleshooting",
  initiative: "I-52",
  labels: {
    "deck.savingPause.title": {
      file: "src/components/builder/SavingPause.tsx",
      en: "Saving is paused",
      fr: "Enregistrement en pause",
    },
    "deck.savingPause.retry": {
      file: "src/components/builder/SavingPause.tsx",
      en: "Try again now",
      fr: "Réessayer maintenant",
    },
    "deck.home.retry": {
      file: "src/app/[locale]/decks/page.tsx",
      en: "Retry",
      fr: "Réessayer",
    },
    "search.clearFilters": {
      file: "src/components/search/EmptySearchResult.tsx",
      en: "Clear filters",
      fr: "Effacer les filtres",
    },
    "search.identityScope.widen": {
      file: "src/components/search/CommanderIdentityChip.tsx",
      en: "Show every color",
      fr: "Voir toutes les couleurs",
    },
    "builder.phoneToolbar.undo": {
      file: "src/components/builder/BuilderPhoneToolbar.tsx",
      en: "Undo",
      fr: "Annuler",
    },
    "auth.userMenu.account": {
      file: "src/components/auth/UserMenu.tsx",
      en: "Account",
      fr: "Compte",
    },
    "problemReport.mine.open": {
      file: "src/components/bug-report/MyReportsLink.tsx",
      en: "See my reports",
      fr: "Voir mes rapports",
    },
  },
  related: ["your-account", "import-a-deck", "getting-started"],
  sources: [
    { kind: "code", file: "src/lib/deck/saving-pause.ts" },
    { kind: "code", file: "src/components/search/search-failure.ts" },
    {
      kind: "code",
      file: "src/components/bug-report/BugReportForm.tsx",
      initiative: "I-52",
    },
  ],
  texts: { en, fr },
};
