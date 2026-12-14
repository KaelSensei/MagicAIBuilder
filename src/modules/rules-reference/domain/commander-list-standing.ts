/**
 * Where a decklist stands under the newest Commander rules this build knows, and which
 * announcements touched it (I-48 slice 4).
 *
 * Rules reference context, pure. The rules and their history are parameters, because the browser runs
 * this and the history must stay out of the bundles that import the format-rules context. It reads names only: bans by category (Conspiracies, ante cards), the
 * colour identity and the deck's size are not its job, and it gives no bracket.
 *
 * @module rules-reference/domain/commander-list-standing
 */
import type {
  CommanderAnnouncement,
  CommanderRulesVersion,
} from "@/modules/format-rules";

/** What a list is read against. */
export interface CommanderRulesHistory {
  /** The version in force. */
  readonly rules: CommanderRulesVersion;
  /** Every announcement, oldest first, the one that published the first Game Changers included. */
  readonly announcements: readonly CommanderAnnouncement[];
}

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
export function commanderListStanding(
  { cards, companion }: CommanderList,
  { rules, announcements }: CommanderRulesHistory
): CommanderListStanding {
  const companionNames = namesIn(companion ? [companion] : []);
  const allNames = namesIn(companion ? [...cards, companion] : cards);
  const deckNames = namesIn(cards);
  const held = {
    banned: allNames,
    bannedAsCompanion: companionNames,
    gameChangers: deckNames,
  };

  return {
    banned: heldOf(rules.banned, held.banned),
    bannedAsCompanion: heldOf(rules.bannedAsCompanion, held.bannedAsCompanion),
    gameChangers: heldOf(rules.gameChangers, held.gameChangers),
    changes: announcements
      .slice(1)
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
