/**
 * A device that holds a saved deck, watched at the moment the session changes
 * (I-19 requirement 3.1). For the tests of the sign-in forms and the user menu.
 *
 * @module offline/testing/session-change
 */
import { vi } from "vitest";
import {
  OFFLINE_LEASE_KEY,
  offlineCopyCacheName,
} from "@/lib/offline/cache-policy";
import { InMemoryCacheStorage } from "@/test/cache-storage-fake";

/** What the device held at a session change, oldest change first. */
export interface WatchedDevice {
  readonly heldAtChange: readonly (readonly string[])[];
  /** Stands for next-auth's `signIn` or `signOut`; it never answers. */
  readonly changeSession: () => Promise<never>;
}

/** Puts a saved deck on the device. Undo with `vi.unstubAllGlobals()`. */
export function aDeviceWithASavedDeck(): WatchedDevice {
  const caches = new InMemoryCacheStorage([offlineCopyCacheName("copy-1")]);
  vi.stubGlobal("caches", caches);
  window.localStorage.setItem(OFFLINE_LEASE_KEY, "{}");
  const heldAtChange: (readonly string[])[] = [];
  return {
    heldAtChange,
    changeSession: () => {
      const lease = window.localStorage.getItem(OFFLINE_LEASE_KEY);
      heldAtChange.push([...caches.names(), ...(lease ? [lease] : [])]);
      return new Promise(() => undefined);
    },
  };
}
