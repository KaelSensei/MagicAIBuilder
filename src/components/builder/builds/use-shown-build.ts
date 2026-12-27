"use client";
/**
 * Which build of the deck the builder shows: `?build=<slug>` in the address (I-55 3.1), or the main
 * build without it.
 *
 * Deck building (ui). In the builder's first load, so it stays this small. The address is read
 * directly rather than through `useSearchParams`, which would hold the page's static shell back.
 *
 * @module builder/builds/use-shown-build
 */
import { useSyncExternalStore } from "react";

const PARAMETER = "build";

const listeners = new Set<() => void>();
let isBackOnMain = false;

function subscribe(onChange: () => void): () => void {
  listeners.add(onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("popstate", onChange);
  };
}

const slugInAddress = (): string | null =>
  new URLSearchParams(window.location.search).get(PARAMETER) || null;

/** The server does not read the address: the page starts from the main build. */
const onTheServer = (): null => null;

/** @returns the slug of the build shown, or null for the main build */
export const useShownBuild = (): string | null =>
  useSyncExternalStore(subscribe, slugInAddress, onTheServer);

/** Shows a build, or the main build for null; the browser's Back returns to the one before. */
export function showBuild(slug: string | null): void {
  const url = new URL(window.location.href);
  if (slug === null) url.searchParams.delete(PARAMETER);
  else url.searchParams.set(PARAMETER, slug);
  if (url.href === window.location.href) return;
  isBackOnMain = slug === null;
  window.history.pushState(null, "", url);
  for (const onChange of listeners) onChange();
}

/** Whether the main build has just taken a build's place, asked once: focus then goes to its name. */
export function takeReturnToMain(): boolean {
  const isReturn = isBackOnMain;
  isBackOnMain = false;
  return isReturn;
}
