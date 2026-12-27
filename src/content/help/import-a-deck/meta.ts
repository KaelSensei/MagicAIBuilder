/**
 * What the article on importing rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/import-a-deck/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

export const IMPORT_A_DECK: HelpArticle = {
  slug: "import-a-deck",
  area: "import",
  initiative: "I-10",
  labels: {
    "common.nav.import": {
      file: "src/components/layout/HeaderDeckActions.tsx",
      en: "Import",
      fr: "Importer",
    },
    "landing.start.import": {
      file: "src/components/landing/StartLink.tsx",
      en: "Import a list",
      fr: "Importer une liste",
    },
    "deck.import.tabText": {
      file: "src/components/deck/ImportDialog.tsx",
      en: "Plain Text",
      fr: "Texte brut",
    },
    "deck.import.previewDecklist": {
      file: "src/components/deck/ImportDialog.tsx",
      en: "Preview decklist",
      fr: "Prévisualiser la liste",
    },
    "deck.import.url.confirmImport": {
      file: "src/components/deck/ImportDialog.tsx",
      en: "Import this preview",
      fr: "Importer cet aperçu",
    },
    "deck.import.file.choose": {
      file: "src/components/deck/ImportFileButton.tsx",
      en: "Import from files…",
      fr: "Importer des fichiers…",
    },
    "deck.import.tabUrl": {
      file: "src/components/deck/ImportDialog.tsx",
      en: "From URL",
      fr: "Depuis une URL",
    },
    "deck.import.import": {
      file: "src/components/deck/ImportFromUrlTab.tsx",
      en: "Import",
      fr: "Importer",
    },
  },
  related: ["export-a-deck", "share-a-deck", "brackets-and-game-changers"],
  sources: [
    { kind: "code", file: "src/lib/deck/import.ts", initiative: "I-10" },
    { kind: "code", file: "src/lib/import/url-import.ts", initiative: "I-10" },
    {
      kind: "code",
      file: "src/lib/import/decklist-files.ts",
      initiative: "I-62",
    },
  ],
  texts: { en, fr },
};
