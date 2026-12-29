/**
 * What the article on brackets rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/brackets-and-game-changers/meta
 */
import {
  BRACKETS,
  COMMANDER_FORMAT,
  methodOf,
} from "@/content/glossary/sources";
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

export const BRACKETS_AND_GAME_CHANGERS: HelpArticle = {
  slug: "brackets-and-game-changers",
  area: "brackets",
  initiative: "I-28",
  labels: {
    "deck.bracketAudit.open": {
      file: "src/components/deck/BracketAuditButton.tsx",
      en: "How is this estimated?",
      fr: "Comment cette estimation est-elle obtenue ?",
    },
    "builder.details.targetBracket": {
      file: "src/components/deck/DeckTargetBracketPicker.tsx",
      en: "Target bracket",
      fr: "Bracket cible",
    },
    "deck.bracket.override": {
      file: "src/components/deck/BracketIndicator.tsx",
      en: "Override",
      fr: "Choisir moi-même",
    },
    "deck.bracket.resetToCalculated": {
      file: "src/components/deck/BracketIndicator.tsx",
      en: "Back to the estimated bracket",
      fr: "Revenir au bracket estimé",
    },
  },
  related: ["getting-started", "import-a-deck"],
  sources: [
    COMMANDER_FORMAT,
    BRACKETS,
    methodOf("bracket-estimate", {
      en: "How we estimate a bracket",
      fr: "Comment nous estimons un bracket",
    }),
    {
      kind: "code",
      file: "src/lib/deck/explain-bracket.ts",
      initiative: "I-77",
    },
  ],
  texts: { en, fr },
};
