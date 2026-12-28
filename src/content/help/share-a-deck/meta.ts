/**
 * What the article on sharing rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/share-a-deck/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

const SHARE_PANEL = "src/components/deck/SharePopoverPanel.tsx";
const VISIBILITY_SWITCH = "src/components/deck/DeckVisibilityToggle.tsx";

export const SHARE_A_DECK: HelpArticle = {
  slug: "share-a-deck",
  area: "sharing",
  initiative: "I-08",
  labels: {
    "deck.share.share": {
      file: "src/components/deck/SharePopover.tsx",
      en: "Share",
      fr: "Partager",
    },
    "deck.share.noLink": {
      file: SHARE_PANEL,
      en: "No share link",
      fr: "Aucun lien de partage",
    },
    "deck.share.copyLink": {
      file: SHARE_PANEL,
      en: "Copy link",
      fr: "Copier le lien",
    },
    "deck.share.linkActive": {
      file: SHARE_PANEL,
      en: "Share link active",
      fr: "Lien de partage actif",
    },
    "deck.visibility.private": {
      file: VISIBILITY_SWITCH,
      en: "Private",
      fr: "Privé",
    },
    "builder.actionLabels.moreActions": {
      file: "src/components/builder/BuilderMoreSheet.tsx",
      en: "More actions",
      fr: "Plus d’actions",
    },
    "deck.visibility.public": {
      file: VISIBILITY_SWITCH,
      en: "Public",
      fr: "Public",
    },
    "builder.builds.dialog.title": {
      file: "src/components/builder/builds/BuildsDialog.tsx",
      en: "Builds of this deck",
      fr: "Configurations de ce deck",
    },
    "builder.builds.dialog.shown": {
      file: "src/components/builder/builds/BuildShownMark.tsx",
      en: "Show with the deck",
      fr: "Montrer avec le deck",
    },
    "deck.embed.openDeck": {
      file: SHARE_PANEL,
      en: "Embed this deck",
      fr: "Intégrer ce deck",
    },
    "deck.embed.copy": {
      file: "src/components/deck/EmbedSnippetPanel.tsx",
      en: "Copy the code",
      fr: "Copier le code",
    },
  },
  related: ["export-a-deck", "import-a-deck"],
  sources: [
    {
      kind: "code",
      file: "src/app/api/decks/[id]/share/route.ts",
      initiative: "I-08",
    },
    { kind: "code", file: "src/lib/deck/shared-deck-lookup.ts" },
    { kind: "code", file: "src/lib/seo/shared-deck-metadata.ts" },
    { kind: "code", file: "src/lib/community/moderation/public-content.ts" },
  ],
  texts: { en, fr },
};
