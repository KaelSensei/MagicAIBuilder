/**
 * The saved copy wired to the real browser (I-19), apart from what saves a
 * deck, so that the offline page loads nothing it does not use.
 *
 * @module offline/browser-copy
 */
import { createCopyStore } from "./copy-store";
import { createLeaseBook } from "./lease";
import { purgeOfflineCopy } from "./purge";
import {
  createSavedCopy,
  type SavedCopy,
  type SavedCopyDeps,
} from "./saved-copy";
import { readSessionAnswer } from "./session-answer";

/** The browser's storage, or null on the server. */
const browserStorage = () =>
  typeof window === "undefined" ? null : window.localStorage;

/** The ports of the saved copy on this device. */
export function savedCopyDeps(): SavedCopyDeps {
  return {
    askSession: () => readSessionAnswer(),
    copies: createCopyStore(),
    leases: createLeaseBook(browserStorage),
    now: () => Date.now(),
    purge: purgeOfflineCopy,
  };
}

/** The deck saved on this device. */
export function browserSavedCopy(): SavedCopy {
  return createSavedCopy(savedCopyDeps());
}
