/**
 * Brings the deck saved on this device in step with the session (I-19 slice
 * 4), on every page. It loads almost nothing where no deck is saved, which is
 * nearly everywhere.
 *
 * @module offline/follow-session
 */
import { areOfflineDecksOn } from "./offline-switch";
import { hasOfflineTrace, purgeOfflineCopy } from "./purge";

/**
 * Renews the copy of the account signed in, and deletes any other. It asks the
 * site itself: `useSession` reads a lost connection as a sign-out.
 *
 * It never rejects. A device it fails on keeps its lease, whose end date and
 * account the offline page checks anyway, and the next page tries again.
 */
export async function followSessionOffline(): Promise<void> {
  try {
    if (!(await hasOfflineTrace())) return;
    if (!areOfflineDecksOn()) return await purgeOfflineCopy();
    const [{ browserSavedCopy }, { readSessionAnswer }] = await Promise.all([
      import("./browser-copy"),
      import("./session-answer"),
    ]);
    await browserSavedCopy().follow(await readSessionAnswer());
  } catch {
    // The code did not load, or the browser refused its storage.
  }
}
