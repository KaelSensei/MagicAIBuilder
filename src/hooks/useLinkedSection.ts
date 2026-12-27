"use client";
/**
 * Opens a page at the section its address names, when that section arrives
 * after the page: the browser looks for it once, and a route with a loading
 * screen sends its content later.
 *
 * `useLinkedItem` does the same for one item of a list, centred.
 *
 * @module hooks/useLinkedSection
 */
import { useEffect } from "react";

/**
 * Scrolls to the named section once it is in the page. A reader who has left
 * the top, by scrolling or by going back, keeps their place.
 *
 * @param anchors - the element ids of the page's sections; memoize the array
 */
export function useLinkedSection(anchors: readonly string[]): void {
  useEffect(() => {
    const anchor = window.location.hash.slice(1);
    if (window.scrollY > 0 || !anchors.includes(anchor)) return;
    document.getElementById(anchor)?.scrollIntoView();
  }, [anchors]);
}
