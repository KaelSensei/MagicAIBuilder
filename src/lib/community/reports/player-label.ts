/**
 * How the moderators' queue names a player.
 *
 * Community context, reports, pure. The public pages show the name alone; a
 * moderator needs the username too, since two players may share a name.
 *
 * @module community/reports/player-label
 */
import { displayNameOf } from "@/lib/social/display-name";

/**
 * `Ana (@ana)`, or the one of the two the player has.
 *
 * @param player - the account, or null once it is deleted
 * @returns null for a deleted account, and for one with neither
 */
export function playerLabelOf(
  player:
    | { readonly name: string | null; readonly username: string | null }
    | null
    | undefined
): string | null {
  const name = displayNameOf(player);
  const username = player?.username ?? null;
  return name === null || username === null || name === username
    ? name
    : `${name} (@${username})`;
}
