"use client";
/**
 * Brings an item of a list to the screen when the page's address ends with its
 * anchor. The browser does this only for what is in the page when it opens;
 * comments and reviews are read afterwards.
 *
 * @module hooks/useLinkedItem
 */
import { useEffect, useRef, type RefObject } from "react";

/** What the item's element takes. */
interface LinkedItem<Element extends HTMLElement> {
  readonly id: string;
  readonly ref: RefObject<Element | null>;
}

/**
 * @param anchor - the item's element id, unique in the page
 * @returns the `id` and `ref` of its element
 */
export function useLinkedItem<Element extends HTMLElement>(
  anchor: string
): LinkedItem<Element> {
  const ref = useRef<Element>(null);
  useEffect(() => {
    if (window.location.hash === `#${anchor}`) {
      ref.current?.scrollIntoView({ block: "center" });
    }
  }, [anchor]);
  return { id: anchor, ref };
}
