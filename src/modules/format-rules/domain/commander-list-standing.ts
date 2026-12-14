/**
 * Where a decklist stands under the newest Commander rules this build knows, and which
 * announcements touched it (I-48 slice 4).
 *
 * Format-rules context, pure. It reads names only: bans by category (Conspiracies, ante cards), the
 * colour identity and the deck's size are not its job, and it gives no bracket.
 *
 * @module format-rules/domain/commander-list-standing
 */
import {
  COMMANDER_ANNOUNCEMENTS,
  currentCommanderRules,
  type CommanderAnnouncement,
} from "@/modules/format-rules/domain/commander-rules-versions";

/** The card names of a deck. Case and repeats do not matter. */
export interface CommanderList {
  /** The command zone and the main deck, without the companion or the cards under consideration. */
  readonly cards: readonly string[];
  readonly companion?: string | null;
}

/** The list's cards on each of today's lists, in name order, and the changes that touched it. */
export interface CommanderListStanding {
  readonly banned: readonly string[];
  /** The companion, when it is banned in that role only. */
  readonly bannedAsCompanion: readonly string[];
  readonly gameChangers: readonly string[];
  /** Newest first, each cut down to the list's cards. */
  readonly changes: readonly Pick<CommanderAnnouncement, "date" | "changes">[];
}

/**
 * Reads a list against the rules.
 *
 * The first Game Changers list is not a change: before it there was no list to differ from.
 */
export function commanderListStanding({
  cards,
  companion,
}: CommanderList): CommanderListStanding {
  const companionNames = namesIn(companion ? [companion] : []);
  const allNames = namesIn(companion ? [...cards, companion] : cards);
  const deckNames = namesIn(cards);
  const held = {
    banned: allNames,
    bannedAsCompanion: companionNames,
    gameChangers: deckNames,
  };
  const rules = currentCommanderRules();

  return {
    banned: heldOf(rules.banned, held.banned),
    bannedAsCompanion: heldOf(rules.bannedAsCompanion, held.bannedAsCompanion),
    gameChangers: heldOf(rules.gameChangers, held.gameChangers),
    changes: COMMANDER_ANNOUNCEMENTS.slice(1)
      .map(({ date, changes }) => ({
        date,
        changes: changes
          .map(({ list, added, removed }) => ({
            list,
            added: heldOf(added, held[list]),
            removed: heldOf(removed, held[list]),
          }))
          .filter(({ added, removed }) => added.length + removed.length > 0),
      }))
      .filter(({ changes }) => changes.length > 0)
      .toReversed(),
  };
}

function namesIn(names: readonly string[]): ReadonlySet<string> {
  return new Set(names.map((name) => name.toLowerCase()));
}

function heldOf(
  listed: readonly string[],
  held: ReadonlySet<string>
): readonly string[] {
  return listed.filter((name) => held.has(name.toLowerCase()));
}
