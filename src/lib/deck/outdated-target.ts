/**
 * Whether a deck's saved target bracket predates the Commander Brackets of
 * 2026-12-14 (#2125, option a: the stored number is kept and the player is
 * asked to check it; no migration writes to decks).
 *
 * Deck building, pure. No date is stored for the target itself, so a deck
 * created before the change counts as holding an older target.
 * Source: https://magic.wizards.com/en/news/announcements/commander-brackets-beta-update-december-14-2026
 * (read 2026-12-14).
 *
 * @module deck/outdated-target
 */

/** The day the current bracket scale was published, at 00:00 UTC. */
const CURRENT_SCALE_SINCE = Date.UTC(2026, 11, 14);

/**
 * Reads whether a deck was made under the former bracket scale.
 *
 * @param createdAt - when the deck was created
 * @returns true when its target may have been chosen on the former scale
 */
export function isOutdatedTarget(createdAt: Date): boolean {
  return createdAt.getTime() < CURRENT_SCALE_SINCE;
}
