/**
 * What the article on printings rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/choose-a-printing/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

export const CHOOSE_A_PRINTING: HelpArticle = {
  slug: "choose-a-printing",
  area: "collection",
  initiative: "I-57",
  labels: {
    "card.ownedPrintingsOnly": {
      file: "src/components/card/PrintingSelectorModal.tsx",
      en: "Owned only",
      fr: "Éditions possédées uniquement",
    },
    "auth.userMenu.account": {
      file: "src/components/auth/UserMenu.tsx",
      en: "Account",
      fr: "Compte",
    },
    "settings.printings.open": {
      file: "src/components/settings/SettingsLinkCard.tsx",
      en: "Choose my printing rule",
      fr: "Choisir ma règle d’édition",
    },
    "settings.printings.fields.ownedFirst": {
      file: "src/components/settings/printings/PrintingRuleFields.tsx",
      en: "If I own a printing of the card, use it first",
      fr: "Si je possède une édition de la carte, la prendre d’abord",
    },
    "settings.printings.save": {
      file: "src/components/settings/printings/SaveRuleButton.tsx",
      en: "Save",
      fr: "Enregistrer",
    },
    "card.printing.rulePick": {
      file: "src/components/card/PrintingTile.tsx",
      en: "Your rule’s pick",
      fr: "Choix de votre règle",
    },
    "card.printing.pin": {
      file: "src/components/card/PrintingTile.tsx",
      en: "Pin",
      fr: "Épingler",
    },
    "settings.printings.pins.heading": {
      file: "src/components/settings/printings/PinnedPrintings.tsx",
      en: "My pinned printings",
      fr: "Mes éditions épinglées",
    },
    "settings.printings.pins.remove": {
      file: "src/components/settings/printings/PinnedPrintings.tsx",
      en: "Unpin",
      fr: "Désépingler",
    },
    "deck.ownPrintingRule.title": {
      file: "src/components/deck/DeckPrintingRuleSlot.tsx",
      en: "This deck’s printing rule",
      fr: "Règle d’édition de ce deck",
    },
    "deck.printingRule.title": {
      file: "src/components/deck/PrintingRuleDialogSlot.tsx",
      en: "Apply my printing rule",
      fr: "Appliquer ma règle d’édition",
    },
    "deck.printingRule.undo.button": {
      file: "src/components/deck/PrintingRuleApplied.tsx",
      en: "Undo",
      fr: "Annuler ce changement",
    },
  },
  related: ["cards-you-own", "import-a-deck"],
  sources: [
    {
      kind: "code",
      file: "src/lib/printing/printing-rule.ts",
      initiative: "I-57",
    },
    {
      kind: "code",
      file: "src/lib/printing/choose-printing.ts",
      initiative: "I-57",
    },
  ],
  texts: { en, fr },
};
