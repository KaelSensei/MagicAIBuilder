/**
 * Where the panel of an info button goes on the screen.
 *
 * Site context, ui, pure. The panel is drawn over the page at a fixed place, so
 * opening it moves nothing and a scrolling column cannot cut it.
 *
 * @module components/help/place-help-tip
 */

/** The box of the button, in the window's coordinates. */
export type AnchorBox = Pick<DOMRect, "left" | "top" | "bottom">;

/** A width and a height, in CSS pixels. */
export interface Size {
  readonly width: number;
  readonly height: number;
}

/** The least space left between the panel and the edge of the window. */
const EDGE = 8;
/** The space between the button and its panel. */
const GAP = 4;

/** `value`, moved as little as needed for `size` pixels to fit in `room`. */
function within(value: number, size: number, room: number): number {
  return Math.max(EDGE, Math.min(value, room - size - EDGE));
}

/**
 * The panel's place: under its button, over it when only that side has the
 * room, and always inside the window.
 */
export function placeHelpTip(
  anchor: AnchorBox,
  panel: Size,
  view: Size
): { readonly left: number; readonly top: number } {
  const under = anchor.bottom + GAP;
  const over = anchor.top - GAP - panel.height;
  const fitsUnder = under + panel.height + EDGE <= view.height;
  return {
    left: within(anchor.left, panel.width, view.width),
    top: within(
      fitsUnder || over < EDGE ? under : over,
      panel.height,
      view.height
    ),
  };
}

/** Whether the button has left the window, scrolled away. */
export function isOutOfView(anchor: AnchorBox, view: Size): boolean {
  return anchor.bottom < 0 || anchor.top > view.height;
}
