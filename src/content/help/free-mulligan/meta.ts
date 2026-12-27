/**
 * What the article on the free mulligan rests on. How to change it: `../articles.ts`.
 *
 * @module content/help/free-mulligan/meta
 */
import type { HelpArticle } from "@/lib/help/article";
import { en } from "./en";
import { fr } from "./fr";

const PLAYTEST = "src/components/playtest/PlaytestModal.tsx";

export const FREE_MULLIGAN: HelpArticle = {
  slug: "free-mulligan",
  area: "playtest",
  initiative: "I-42",
  labels: {
    "builder.actionLabels.playtest": {
      file: "src/app/[locale]/builder/[deckId]/page.tsx",
      en: "Playtest",
      fr: "Tester",
    },
    "playtest.start.multiplayer": {
      file: "src/components/playtest/TableSize.tsx",
      en: "Multiplayer game (more than two players)",
      fr: "Partie multijoueur (plus de deux joueurs)",
    },
    "playtest.start.action": {
      file: PLAYTEST,
      en: "Draw opening hand",
      fr: "Piocher la main de départ",
    },
    "playtest.mulligan": {
      file: PLAYTEST,
      en: "Mulligan",
      fr: "Mulligan",
    },
    "playtest.keepDrill.open": {
      file: PLAYTEST,
      en: "Keep or mulligan drill",
      fr: "Exercice : garder ou mulligan",
    },
  },
  related: ["getting-started", "brackets-and-game-changers"],
  sources: [
    { kind: "rule", rule: "103.5" },
    { kind: "rule", rule: "103.5c" },
    { kind: "rule", rule: "800.1" },
    {
      kind: "web",
      url: "https://www.duelcommander.org/rules/duelcommander_comprehensiverules/",
      label: {
        en: "Duel Commander rules, rules 201.1 and 401.2 (read on December 27, 2026)",
        fr: "Règles du Duel Commander, règles 201.1 et 401.2, en anglais (lues le 27 décembre 2026)",
      },
    },
    {
      kind: "code",
      file: "src/lib/playtest/free-mulligan.ts",
      initiative: "I-42",
    },
  ],
  texts: { en, fr },
};
