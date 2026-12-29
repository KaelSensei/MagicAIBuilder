"use client";
/**
 * Which build of the deck the builder shows (I-55 3.1): the one in the address, `?build=<slug>`;
 * for an address that asks for nothing, the last one viewed in this browser; else the main build.
 *
 * Deck building (ui). In the builder's first load, so it stays this small. The address is read
 * directly rather than through `useSearchParams`, which would hold the page's static shell back.
 *
 * @module builder/builds/use-shown-build
 */
import { useCallback, useSyncExternalStore } from "react";
import {
  lastBuildOf,
  rememberBuild,
} from "@/lib/deck/builds/last-build-memory";

const PARAMETER = "build";

const listeners = new Set<() => void>();
let isBackOnMain = false;

/**
 * The build this visit of the deck opened on, for an address that asks for nothing. The memory is
 * read once: another tab that views a build must not change what this one is editing.
 */
let visit: { readonly deckId: string; readonly slug: string | null } | null =
  null;

function openedOn(deckId: string): string | null {
  if (visit?.deckId !== deckId) visit = { deckId, slug: lastBuildOf(deckId) };
  return visit.slug;
}

/** From now on, the plain address is the main build's. */
function choose(deckId: string, slug: string | null): void {
  visit = { deckId, slug: null };
  rememberBuild(deckId, slug);
}

const slugInAddress = (): string | null =>
  new URLSearchParams(window.location.search).get(PARAMETER) || null;

function tellListeners(): void {
  for (const onChange of listeners) onChange();
}

/** The server does not read the address: the page starts from the main build. */
const onTheServer = (): null => null;

/** @returns the slug of the build shown, or null for the main build */
export function useShownBuild(deckId: string): string | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const onPopState = () => {
        const { pathname } = window.location;
        // Back to the main build is a choice, as the button to it is. Back to another page is not.
        if (pathname.endsWith(`/${deckId}`) && slugInAddress() === null) {
          choose(deckId, null);
        }
        onChange();
      };
      listeners.add(onChange);
      window.addEventListener("popstate", onPopState);
      return () => {
        visit = null;
        listeners.delete(onChange);
        window.removeEventListener("popstate", onPopState);
      };
    },
    [deckId]
  );
  return useSyncExternalStore(
    subscribe,
    () =>
      slugInAddress() ??
      // A link that asks for something else, such as a card to add, is about the main build.
      (window.location.search === "" ? openedOn(deckId) : null),
    onTheServer
  );
}

/** Shows a build, or the main build for null; the browser's Back returns to the one before. */
export function showBuild(deckId: string, slug: string | null): void {
  choose(deckId, slug);
  isBackOnMain = slug === null;
  const url = new URL(window.location.href);
  if (slug === null) url.searchParams.delete(PARAMETER);
  else url.searchParams.set(PARAMETER, slug);
  if (url.href !== window.location.href) {
    window.history.pushState(null, "", url);
  }
  tellListeners();
}

/**
 * Says that the deck has the build on screen, so that the address names it and the deck opens on it
 * next time.
 */
export function settleOnBuild(deckId: string, slug: string): void {
  rememberBuild(deckId, slug);
  if (slugInAddress() !== null) return;
  const url = new URL(window.location.href);
  url.searchParams.set(PARAMETER, slug);
  window.history.replaceState(null, "", url);
}

/**
 * Forgets the build on screen, which the deck no longer has. One that only the memory asked for
 * gives way to the main build; one the address asks for stays, and the player is told.
 */
export function forgetMissingBuild(deckId: string, slug: string): void {
  if (lastBuildOf(deckId) === slug) choose(deckId, null);
  else if (visit?.slug === slug) visit = { deckId, slug: null };
  tellListeners();
}

/** Whether the main build has just taken a build's place, asked once: focus then goes to its name. */
export function takeReturnToMain(): boolean {
  const isReturn = isBackOnMain;
  isBackOnMain = false;
  return isReturn;
}
