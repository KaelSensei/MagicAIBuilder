/**
 * The Commander rules as dated versions: the banned list, the cards banned as a companion and the
 * Game Changers, as Wizards' announcements set them (I-48 slice 1).
 *
 * Format-rules context, pure. The history is a starting list plus what each announcement changed,
 * so an update is one more entry of `COMMANDER_ANNOUNCEMENTS`, and every version is derived.
 * Cards are named by their exact Oracle name, because a stored deck card has no Oracle id.
 *
 * Not responsible for: the bracket table (`lib/constants/brackets.ts`), today's status of a card
 * (Scryfall's `legalities` and `game_changer` stay the live source), and the bans by category
 * (Conspiracies, ante cards, cards removed for their content), which Wizards lists by reference.
 *
 * Sources: the five announcements below and
 * https://magic.wizards.com/en/banned-restricted-list, all read on 2026-12-14. The starting banned
 * list is the list of that morning with the unbans of 2025-04-22 and 2026-02-09 put back: Wizards
 * banned no card by name in between.
 *
 * @module format-rules/domain/commander-rules-versions
 */

/** A list of cards an announcement can change. */
export type CommanderRulesList =
  "banned" | "bannedAsCompanion" | "gameChangers";

/** What one announcement did to one list, in name order. */
export interface CommanderListChange {
  readonly list: CommanderRulesList;
  readonly added: readonly string[];
  readonly removed: readonly string[];
}

/** One announcement by Wizards that changed a list. */
export interface CommanderAnnouncement {
  /** Publication day, `YYYY-MM-DD`: the changes are in force from that day. */
  readonly date: string;
  readonly url: string;
  readonly changes: readonly CommanderListChange[];
}

/** The three lists in force from `announcedOn` until the next announcement, each in name order. */
export type CommanderRulesVersion = Readonly<
  Record<CommanderRulesList, readonly string[]>
> & {
  readonly announcedOn: string;
  readonly url: string;
};

/** The cards banned by name on 2025-02-11, before any bracket announcement. */
const BANNED_AT_START: readonly string[] = [
  "Ancestral Recall",
  "Balance",
  "Biorhythm",
  "Black Lotus",
  "Braids, Cabal Minion",
  "Channel",
  "Chaos Orb",
  "Coalition Victory",
  "Dockside Extortionist",
  "Emrakul, the Aeons Torn",
  "Erayo, Soratami Ascendant",
  "Falling Star",
  "Fastbond",
  "Flash",
  "Gifts Ungiven",
  "Golos, Tireless Pilgrim",
  "Griselbrand",
  "Hullbreacher",
  "Iona, Shield of Emeria",
  "Jeweled Lotus",
  "Karakas",
  "Leovold, Emissary of Trest",
  "Library of Alexandria",
  "Limited Resources",
  "Lutri, the Spellchaser",
  "Mana Crypt",
  "Mox Emerald",
  "Mox Jet",
  "Mox Pearl",
  "Mox Ruby",
  "Mox Sapphire",
  "Nadu, Winged Wisdom",
  "Panoptic Mirror",
  "Paradox Engine",
  "Primeval Titan",
  "Prophet of Kruphix",
  "Recurring Nightmare",
  "Rofellos, Llanowar Emissary",
  "Shahrazad",
  "Sundering Titan",
  "Sway of the Stars",
  "Sylvan Primordial",
  "Time Vault",
  "Time Walk",
  "Tinker",
  "Tolarian Academy",
  "Trade Secrets",
  "Upheaval",
  "Yawgmoth's Bargain",
];

/** Every announcement since the brackets began, oldest first. Add the next one at the end. */
export const COMMANDER_ANNOUNCEMENTS: readonly CommanderAnnouncement[] = [
  {
    date: "2025-02-11",
    url: "https://magic.wizards.com/en/news/announcements/introducing-commander-brackets-beta",
    changes: [
      {
        list: "gameChangers",
        added: [
          "Ad Nauseam",
          "Ancient Tomb",
          "Bolas's Citadel",
          "Chrome Mox",
          "Cyclonic Rift",
          "Demonic Tutor",
          "Drannith Magistrate",
          "Enlightened Tutor",
          "Expropriate",
          "Fierce Guardianship",
          "Force of Will",
          "Gaea's Cradle",
          "Glacial Chasm",
          "Grand Arbiter Augustin IV",
          "Grim Monolith",
          "Imperial Seal",
          "Jeska's Will",
          "Jin-Gitaxias, Core Augur",
          "Kinnan, Bonder Prodigy",
          "Lion's Eye Diamond",
          "Mana Vault",
          "Mox Diamond",
          "Mystical Tutor",
          "Opposition Agent",
          "Rhystic Study",
          "Serra's Sanctum",
          "Smothering Tithe",
          "Survival of the Fittest",
          "Tergrid, God of Fright",
          "Thassa's Oracle",
          "The One Ring",
          "The Tabernacle at Pendrell Vale",
          "Trinisphere",
          "Trouble in Pairs",
          "Underworld Breach",
          "Urza, Lord High Artificer",
          "Vampiric Tutor",
          "Vorinclex, Voice of Hunger",
          "Winota, Joiner of Forces",
          "Yuriko, the Tiger's Shadow",
        ],
        removed: [],
      },
    ],
  },
  {
    date: "2025-04-22",
    url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-april-22-2025",
    changes: [
      {
        list: "banned",
        added: [],
        removed: [
          "Braids, Cabal Minion",
          "Coalition Victory",
          "Gifts Ungiven",
          "Panoptic Mirror",
          "Sway of the Stars",
        ],
      },
      {
        list: "gameChangers",
        added: [
          "Aura Shards",
          "Braids, Cabal Minion",
          "Coalition Victory",
          "Consecrated Sphinx",
          "Crop Rotation",
          "Deflecting Swat",
          "Field of the Dead",
          "Food Chain",
          "Gamble",
          "Gifts Ungiven",
          "Humility",
          "Intuition",
          "Mishra's Workshop",
          "Narset, Parter of Veils",
          "Natural Order",
          "Necropotence",
          "Notion Thief",
          "Orcish Bowmasters",
          "Panoptic Mirror",
          "Seedborn Muse",
          "Sway of the Stars",
          "Teferi's Protection",
          "Worldly Tutor",
        ],
        removed: ["Trinisphere", "Trouble in Pairs"],
      },
    ],
  },
  {
    date: "2025-10-21",
    url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-october-21-2025",
    changes: [
      {
        list: "gameChangers",
        added: [],
        removed: [
          "Deflecting Swat",
          "Expropriate",
          "Food Chain",
          "Jin-Gitaxias, Core Augur",
          "Kinnan, Bonder Prodigy",
          "Sway of the Stars",
          "Urza, Lord High Artificer",
          "Vorinclex, Voice of Hunger",
          "Winota, Joiner of Forces",
          "Yuriko, the Tiger's Shadow",
        ],
      },
    ],
  },
  {
    date: "2026-02-09",
    url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-february-9-2026",
    changes: [
      {
        list: "banned",
        added: [],
        removed: ["Biorhythm", "Lutri, the Spellchaser"],
      },
      {
        list: "bannedAsCompanion",
        added: ["Lutri, the Spellchaser"],
        removed: [],
      },
      { list: "gameChangers", added: ["Biorhythm", "Farewell"], removed: [] },
    ],
  },
  {
    // Wizards published the bans and the brackets as two articles that day; the unbans are also in
    // https://magic.wizards.com/en/news/announcements/commander-banned-and-restricted-december-14-2026
    date: "2026-12-14",
    url: "https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026",
    changes: [
      {
        list: "banned",
        added: [],
        removed: ["Griselbrand", "Sylvan Primordial"],
      },
      {
        list: "gameChangers",
        added: [
          "Demonic Consultation",
          "Displacer Kitten",
          "Entomb",
          "Gemstone Caverns",
          "Griselbrand",
          "Mana Drain",
          "Mox Amber",
          "Mox Opal",
          "Sylvan Primordial",
          "Tainted Pact",
        ],
        removed: [
          "Biorhythm",
          "Coalition Victory",
          "Consecrated Sphinx",
          "Panoptic Mirror",
        ],
      },
    ],
  },
];

/**
 * The announcement Wizards published on a day, for its own page (I-48 requirement 5.1).
 *
 * @param date - any text from the address; only an announcement's exact `YYYY-MM-DD` matches
 * @returns the announcement, or null when none was published that day or the text is no day
 */
export function commanderAnnouncementOn(
  date: string
): CommanderAnnouncement | null {
  return (
    COMMANDER_ANNOUNCEMENTS.find(
      (announcement) => announcement.date === date
    ) ?? null
  );
}

/**
 * The rules in force on a day.
 *
 * @param date - a day, `YYYY-MM-DD`
 * @returns the version, or null before 2025-02-11, when no bracket or Game Changer existed
 */
export function commanderRulesOn(date: string): CommanderRulesVersion | null {
  return (
    versionsOf(COMMANDER_ANNOUNCEMENTS).findLast(
      ({ announcedOn }) => announcedOn <= date
    ) ?? null
  );
}

/** The newest version this build knows, whatever the day. */
export function currentCommanderRules(): CommanderRulesVersion {
  const newest = versionsOf(COMMANDER_ANNOUNCEMENTS).at(-1);
  if (newest === undefined) throw new Error("no Commander announcement");
  return newest;
}

/**
 * Derives each version from the one before. Called on demand, never when the module loads: work at
 * load time would keep the whole history in the bundle of every page that imports this context.
 */
function versionsOf(
  announcements: readonly CommanderAnnouncement[]
): readonly CommanderRulesVersion[] {
  const versions: CommanderRulesVersion[] = [];
  let lists: Readonly<Record<CommanderRulesList, readonly string[]>> = {
    banned: BANNED_AT_START,
    bannedAsCompanion: [],
    gameChangers: [],
  };
  for (const { date, url, changes } of announcements) {
    for (const change of changes) {
      lists = { ...lists, [change.list]: changed(lists[change.list], change) };
    }
    versions.push({ ...lists, announcedOn: date, url });
  }
  return versions;
}

function changed(
  names: readonly string[],
  { added, removed }: CommanderListChange
): readonly string[] {
  return [...names.filter((name) => !removed.includes(name)), ...added].sort(
    (left, right) => left.localeCompare(right, "en")
  );
}
