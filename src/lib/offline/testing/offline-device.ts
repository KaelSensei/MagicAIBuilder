/**
 * A device and its connection for the offline use cases' tests (ADR 0005):
 * an in-memory copy store, the browser's real storage for the lease, and a
 * site whose answers the test sets.
 *
 * @module offline/testing/offline-device
 */
import type { ApiDeck } from "@/lib/db/deck-api";
import type { SessionAnswer } from "@/lib/offline/access";
import { createLeaseBook } from "@/lib/offline/lease";
import type { OfflineFile } from "@/lib/offline/copy-store";
import type { SaveDeckDeps } from "@/lib/offline/save-deck";
import type { SavedCopyDeps } from "@/lib/offline/saved-copy";
import { InMemoryCopyStore } from "./in-memory-copy-store";
import { anApiDeck } from "./offline-copy-builder";

const DAY = 24 * 60 * 60 * 1000;

/** When a test starts, by the device's clock. */
export const NOON = Date.UTC(2026, 11, 25, 12);

/** The device, and what its test may change. */
export class OfflineDevice {
  readonly copies = new InMemoryCopyStore();
  readonly leases = createLeaseBook(() => window.localStorage);
  time = NOON;
  isSupported = true;
  session: SessionAnswer = OfflineDevice.signedIn("player-a");
  /** The deck the site answers, or what the request fails with. */
  deck: ApiDeck | Error = anApiDeck();
  /** Pictures the site fails to send. */
  readonly failingPictures = new Set<string>();
  /** Runs when a picture is asked for, before it is answered. */
  onPicture: (url: string) => void | Promise<void> = () => undefined;
  /** Every picture asked for over the connection, in order. */
  readonly picturesAsked: string[] = [];
  pageFailure: Error | null = null;
  workerFailure: Error | null = null;
  isWorkerRunning = false;
  #copies = 0;

  /** An account signed in for a week from {@link NOON}. */
  static signedIn(
    accountId: string,
    expiresAt = NOON + 7 * DAY
  ): SessionAnswer {
    return { kind: "signedIn", accountId, expiresAt };
  }

  /** What reads, renews and deletes the saved copy. */
  savedCopyDeps(): SavedCopyDeps {
    return {
      askSession: () => Promise.resolve(this.session),
      copies: this.copies,
      leases: this.leases,
      now: () => this.time,
      purge: async () => {
        window.localStorage.clear();
        await this.copies.keepOnly(null);
        this.isWorkerRunning = false;
      },
    };
  }

  /** What saves a deck. */
  saveDeckDeps(): SaveDeckDeps {
    return {
      ...this.savedCopyDeps(),
      isSupported: () => this.isSupported,
      newCopyId: () => `copy-${++this.#copies}`,
      fetchDeck: () =>
        this.deck instanceof Error
          ? Promise.reject(this.deck)
          : Promise.resolve(this.deck),
      fetchPage: () =>
        this.pageFailure
          ? Promise.reject(this.pageFailure)
          : Promise.resolve(savedPage()),
      fetchPicture: async (url, signal) => {
        this.picturesAsked.push(url);
        await this.onPicture(url);
        signal.throwIfAborted();
        return this.failingPictures.has(url)
          ? null
          : new Blob([url], { type: "image/webp" });
      },
      startWorker: () => {
        if (this.workerFailure) return Promise.reject(this.workerFailure);
        this.isWorkerRunning = true;
        return Promise.resolve();
      },
    };
  }
}

/** The page's two files: 10 bytes in all. */
function savedPage(): readonly OfflineFile[] {
  return [
    { path: "/_next/static/a.js", response: new Response("abcd") },
    { path: "/offline/en", response: new Response("<html>") },
  ];
}
