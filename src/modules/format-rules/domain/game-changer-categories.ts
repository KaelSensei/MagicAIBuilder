/**
 * The category Wizards gives each Game Changer (#2127).
 *
 * Format-rules context, pure. Source: "Game Changer categorization" in
 * https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026,
 * read on 2026-12-14. Wizards also calls Tainted Pact a combo piece but prints it under Tutors only,
 * so each card is here once. Only Permanent Fast Mana carries a rule, the bracket limits of #2126.
 * A test fails when the list in force (`commander-rules-versions.ts`) holds other cards.
 *
 * @module format-rules/domain/game-changer-categories
 */

/** Wizards' five categories. */
export type GameChangerCategoryId =
  | "disruption"
  | "tutors"
  | "resourceAdvantage"
  | "permanentFastMana"
  | "comboPieces";

/** One category and its cards, by exact Oracle name, in name order. */
export interface GameChangerCategory {
  readonly id: GameChangerCategoryId;
  readonly cards: readonly string[];
}

/** The categories in Wizards' order. */
export const GAME_CHANGER_CATEGORIES: readonly GameChangerCategory[] = [
  {
    id: "disruption",
    cards: [
      "Aura Shards",
      "Braids, Cabal Minion",
      "Cyclonic Rift",
      "Drannith Magistrate",
      "Farewell",
      "Fierce Guardianship",
      "Force of Will",
      "Glacial Chasm",
      "Grand Arbiter Augustin IV",
      "Humility",
      "Narset, Parter of Veils",
      "Notion Thief",
      "Opposition Agent",
      "Orcish Bowmasters",
      "Teferi's Protection",
      "Tergrid, God of Fright",
      "The Tabernacle at Pendrell Vale",
    ],
  },
  {
    id: "tutors",
    cards: [
      "Crop Rotation",
      "Demonic Consultation",
      "Demonic Tutor",
      "Enlightened Tutor",
      "Entomb",
      "Gamble",
      "Gifts Ungiven",
      "Imperial Seal",
      "Intuition",
      "Mystical Tutor",
      "Natural Order",
      "Survival of the Fittest",
      "Tainted Pact",
      "Vampiric Tutor",
      "Worldly Tutor",
    ],
  },
  {
    id: "resourceAdvantage",
    cards: [
      "Bolas's Citadel",
      "Field of the Dead",
      "Griselbrand",
      "Jeska's Will",
      "Mana Drain",
      "Necropotence",
      "Rhystic Study",
      "Seedborn Muse",
      "Smothering Tithe",
      "Sylvan Primordial",
      "The One Ring",
    ],
  },
  {
    id: "permanentFastMana",
    cards: [
      "Ancient Tomb",
      "Chrome Mox",
      "Gaea's Cradle",
      "Gemstone Caverns",
      "Grim Monolith",
      "Lion's Eye Diamond",
      "Mana Vault",
      "Mishra's Workshop",
      "Mox Amber",
      "Mox Diamond",
      "Mox Opal",
      "Serra's Sanctum",
    ],
  },
  {
    id: "comboPieces",
    cards: [
      "Ad Nauseam",
      "Displacer Kitten",
      "Thassa's Oracle",
      "Underworld Breach",
    ],
  },
];
