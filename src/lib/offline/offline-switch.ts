/**
 * The switch of the offline copy (I-19): on, unless the build sets
 * `NEXT_PUBLIC_OFFLINE_DECKS=off`.
 *
 * Off, no page offers to save a deck, and the next page a device loads deletes
 * the copy it holds and stops its worker (`OfflineCopyGuard`).
 *
 * @module offline/offline-switch
 */

/** Whether a player may save a deck on their device. */
export function areOfflineDecksOn(): boolean {
  return process.env.NEXT_PUBLIC_OFFLINE_DECKS !== "off";
}
