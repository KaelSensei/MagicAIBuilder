"use client";
/**
 * The build of this page once nothing of it waits to be saved (I-55 7.6).
 *
 * Deck building (ui), over the page's build editor.
 *
 * @module builder/builds/stored-build
 */
import {
  buildKey,
  type BuildAddress,
  type BuildEntry,
  type OpenBuild,
} from "@/lib/deck/builds/build-editor";
import { pageBuilds } from "./builds-on-page";

/** The build when it is stored, null when it cannot be, undefined while edits are on their way. */
function settled(entry: BuildEntry | undefined): OpenBuild | null | undefined {
  if (entry?.kind !== "open") return null;
  const { waiting, failure } = entry.build;
  if (waiting.length === 0) return entry.build;
  return failure === null ? undefined : null;
}

/** @returns the build as it is stored; null when edits of it could not be, or it is gone */
export function storedBuild(address: BuildAddress): Promise<OpenBuild | null> {
  const { entries } = pageBuilds;
  const now = () => settled(entries.getState()[buildKey(address)]);
  const build = now();
  if (build !== undefined) return Promise.resolve(build);
  return new Promise((resolve) => {
    const unsubscribe = entries.subscribe(() => {
      const later = now();
      if (later === undefined) return;
      unsubscribe();
      resolve(later);
    });
  });
}
