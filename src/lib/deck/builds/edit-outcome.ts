/**
 * What became of one edit of a build, for a dialog that waits for it (I-55 3.5).
 *
 * Deck building, client application, on the page's build editor. Not responsible for the notice of
 * edits not saved, which the build's screen shows.
 *
 * @module deck/builds/edit-outcome
 */
import type { StoreApi } from "zustand/vanilla";
import {
  buildKey,
  type BuildAddress,
  type BuildEntries,
  type BuildEntry,
} from "./build-editor";
import type { BuildEdit } from "./build-edit";

/**
 * - `saved`: the server stored it;
 * - `waiting`: it shows in the build and is not stored yet, for the reason the build gives;
 * - `dropped`: it no longer fits the build, and nothing of it is left.
 */
export type EditOutcome = "saved" | "waiting" | "dropped";

/**
 * Settles once the edit is stored, stopped or dropped.
 *
 * @param edit - the very object given to `BuildEditor.edit`, just accepted
 */
export function outcomeOf(
  entries: StoreApi<BuildEntries>,
  address: BuildAddress,
  edit: BuildEdit
): Promise<EditOutcome> {
  // A failure from before the edit says nothing of it, except the one that sends nothing more.
  let isSent = false;
  const read = (entry: BuildEntry | undefined): EditOutcome | null => {
    if (entry?.kind !== "open") return "dropped";
    const { waiting, failure } = entry.build;
    if (!waiting.includes(edit)) return failure === null ? "saved" : "dropped";
    isSent ||= failure === null || failure === "mainChanged";
    return failure !== null && isSent ? "waiting" : null;
  };
  const now = () => read(entries.getState()[buildKey(address)]);

  return new Promise((resolve) => {
    const settle = (outcome: EditOutcome | null) => {
      if (outcome === null) return;
      unsubscribe();
      resolve(outcome);
    };
    const unsubscribe = entries.subscribe(() => settle(now()));
    settle(now());
  });
}
