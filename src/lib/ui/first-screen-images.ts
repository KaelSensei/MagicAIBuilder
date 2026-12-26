/**
 * Which images of a grid the browser asks for as the page opens.
 *
 * Shared kernel (ui policy), pure. The images on the first screen must not wait
 * for the layout, and the ones far below must not take their connection
 * (I-71, first images).
 *
 * @module lib/ui/first-screen-images
 */

/** The two attributes of an `<img>`, or of `next/image`, that say when it loads. */
export interface ImageLoading {
  readonly loading: "eager" | "lazy";
  readonly fetchPriority?: "high";
}

/** How many images of a grid the first screen shows, by the width of the screen. */
export interface FirstScreen {
  /** On a phone: these go before every other image of the page. */
  readonly onAPhone: number;
  /** In the first row of the widest layout; never fewer than on a phone. */
  readonly inTheWidestRow: number;
}

const FIRST: ImageLoading = { loading: "eager", fetchPriority: "high" };
const WITH_THE_PAGE: ImageLoading = { loading: "eager" };

/** For an image below the first screen: the browser asks for it as the reader comes near. */
export const WHEN_REACHED: ImageLoading = { loading: "lazy" };

/**
 * The library's grid, `LIBRARY_GRID_CLASS`: one column on a phone and four on a
 * wide screen. At 390 x 844 the second deck shows on a profile and starts 14 px
 * under the screen on My Decks (measured 2026-12-26).
 */
export const LIBRARY_FIRST_SCREEN: FirstScreen = {
  onAPhone: 2,
  inTheWidestRow: 4,
};

/**
 * When the image at `index` loads. The server does not know the screen, so
 * the phone's images go first, and the rest of a wide row comes with the page
 * without going before them.
 *
 * @param index - the image's place in the grid, from 0
 * @param screen - what the first screen of that grid shows
 * @returns the same object for the same answer, so a memoized card stays as it is
 */
export function imageLoadingAt(
  index: number,
  { onAPhone, inTheWidestRow }: FirstScreen
): ImageLoading {
  if (index < onAPhone) return FIRST;
  return index < inTheWidestRow ? WITH_THE_PAGE : WHEN_REACHED;
}
