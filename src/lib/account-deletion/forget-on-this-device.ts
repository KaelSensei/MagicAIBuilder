/**
 * Takes a deleted account's data off this browser.
 *
 * Players context, client. What belongs to the account goes: the deck saved
 * for offline, the playtests it saved, which deck it had open and on which build. What belongs
 * to the browser stays, as after a sign-out: display settings, saved search
 * filters and the decks a guest made here. The page says so before the
 * deletion. The stores in memory go with the full page load that follows.
 *
 * @module account-deletion/forget-on-this-device
 */
import { forgetLastBuilds } from "@/lib/deck/builds/last-build-memory";
import {
  browserStorage,
  createOpenDeckMemory,
} from "@/lib/deck/open-deck-memory";
import { purgeOfflineCopy } from "@/lib/offline/purge";
import { forgetSavedGames } from "@/lib/playtest/browser-saved-game-store";

/** Never rejects, and takes at most the few seconds of `purgeOfflineCopy`. */
export async function forgetAccountOnThisDevice(
  accountId: string
): Promise<void> {
  forgetSavedGames(accountId);
  // Nobody is signed in any more, which is what forgets the open deck.
  createOpenDeckMemory(browserStorage).follow(null, null);
  forgetLastBuilds();
  await purgeOfflineCopy();
}
