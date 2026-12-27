/**
 * What the article on exporting rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/export-a-deck/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

export const EXPORT_A_DECK: HelpArticle = {
  slug: "export-a-deck",
  area: "import",
  initiative: "I-50",
  labels: {
    "builder.actionLabels.export": {
      file: "src/app/[locale]/builder/[deckId]/page.tsx",
      en: "Export",
      fr: "Exporter",
    },
    "deck.export.open": {
      file: "src/components/deck/ViewerExportButton.tsx",
      en: "Export",
      fr: "Exporter",
    },
    "deck.export.registrationSheet.print": {
      file: "src/components/deck/RegistrationSheetRow.tsx",
      en: "Print registration sheet",
      fr: "Imprimer la feuille d’inscription",
    },
    "deck.export.proxySheets": {
      file: "src/components/deck/ExportModal.tsx",
      en: "Export Proxy Sheets (Print / PDF)",
      fr: "Exporter les planches de proxys (Print / PDF)",
    },
    "deck.export.spokenText.download": {
      file: "src/components/deck/SpokenTextRow.tsx",
      en: "Download the screen reader list",
      fr: "Télécharger la liste pour lecteur d’écran",
    },
  },
  related: ["import-a-deck", "share-a-deck"],
  sources: [
    {
      kind: "code",
      file: "src/lib/deck/exports/contract.ts",
      initiative: "I-50",
    },
    { kind: "code", file: "src/lib/deck/export-offer.ts" },
    { kind: "code", file: "src/lib/deck/exports/verified-imports.ts" },
  ],
  texts: { en, fr },
};
