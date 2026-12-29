"use client";
/**
 * The page's one build editor, on the real requests (I-55 slice 3): its waiting edits outlive the
 * screen of their build, as the deck store's do.
 *
 * Deck building (ui), loaded with the builds' dialog or screen. It sends the edits again when the
 * network returns, tells the player when edits of a build they left are not saved, and lets the
 * browser ask before the page closes on them.
 *
 * @module builder/builds/builds-on-page
 */
import { useStore } from "zustand";
import { useToastStore } from "@/hooks/useToast";
import { useCopyCommitmentStore } from "@/lib/collection/copy-commitment-store";
import {
  editDeckBuildCards,
  fetchDeckBuild,
  markDeckBuildReviewed,
  reviewDeckBuild,
} from "@/lib/db/deck-build-api";
import {
  buildKey,
  createBuildEditor,
  type BuildAddress,
  type BuildEntry,
} from "@/lib/deck/builds/build-editor";
import { useDeckStore } from "@/lib/deck/store";

/** Presses this close together leave in one request. */
const PAUSE_MS = 400;

/** The longest a build waits for the main build's own edits before it is read. */
const MAIN_SAVED_WITHIN_MS = 10_000;

/** The builds with their screen mounted. */
const onScreen = new Set<string>();

/** Settles once the main build's edits are stored, so that the build is read against them. */
export function mainBuildSaved(): Promise<void> {
  const isSaving = () => {
    const { isSyncing, isSavingPaused } = useDeckStore.getState();
    return isSyncing && !isSavingPaused;
  };
  if (!isSaving()) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      unsubscribe();
      clearTimeout(timer);
      resolve();
    };
    const unsubscribe = useDeckStore.subscribe(() => {
      if (!isSaving()) done();
    });
    const timer = setTimeout(done, MAIN_SAVED_WITHIN_MS);
  });
}

/**
 * Reads the counts of the copies the player's decks use again, if this page shows any: a build that
 * changed may need more of them (8.1). The deck store tells of the main build's changes itself.
 */
export function readCopiesAgain(): void {
  void useCopyCommitmentStore.getState().invalidate();
}

/** A write of a build, after which the copies are counted again. */
const thenReadCopies =
  <Args extends readonly unknown[], Answer>(
    write: (...args: Args) => Promise<Answer>
  ) =>
  async (...args: Args): Promise<Answer> => {
    const answer = await write(...args);
    readCopiesAgain();
    return answer;
  };

function tellNotSaved(address: BuildAddress): void {
  const entry = pageBuilds.entries.getState()[buildKey(address)];
  if (entry?.kind !== "open" || onScreen.has(buildKey(address))) return;
  useToastStore.getState().add("error", {
    key: "deck.sync.buildNotSaved",
    values: { name: entry.build.build.name },
  });
}

/** The builds open in this page. */
export const pageBuilds = createBuildEditor({
  read: async ({ deckId, slug }) => {
    await mainBuildSaved();
    return fetchDeckBuild(deckId, slug);
  },
  save: thenReadCopies(editDeckBuildCards),
  review: thenReadCopies(reviewDeckBuild),
  markReviewed: markDeckBuildReviewed,
  pause: () => new Promise((resolve) => setTimeout(resolve, PAUSE_MS)),
  onFailure: tellNotSaved,
});

const openEntries = () =>
  Object.entries(pageBuilds.entries.getState()).flatMap(([key, entry]) => {
    if (entry.kind !== "open") return [];
    const at = key.indexOf("/");
    const address = { deckId: key.slice(0, at), slug: key.slice(at + 1) };
    return [{ address, build: entry.build }];
  });

window.addEventListener("online", () => {
  for (const { address, build } of openEntries()) {
    if (build.failure === "noAnswer") pageBuilds.retry(address);
  }
});

window.addEventListener("beforeunload", (event) => {
  if (openEntries().some(({ build }) => build.waiting.length > 0)) {
    event.preventDefault();
  }
});

/**
 * Says that a build's screen is up.
 *
 * @returns what to call when it leaves: edits it could not save are then told in a toast
 */
export function enterBuildScreen(address: BuildAddress): () => void {
  onScreen.add(buildKey(address));
  return () => {
    onScreen.delete(buildKey(address));
    const entry = pageBuilds.entries.getState()[buildKey(address)];
    if (entry?.kind !== "open") return;
    const { failure, waiting } = entry.build;
    if (failure !== null && waiting.length > 0) tellNotSaved(address);
  };
}

/** @returns where a build stands, or undefined before it was opened */
export const useBuildEntry = (address: BuildAddress): BuildEntry | undefined =>
  useStore(pageBuilds.entries, (entries) => entries[buildKey(address)]);
