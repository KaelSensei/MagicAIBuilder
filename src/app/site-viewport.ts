/**
 * The viewport of every page, shared by every root layout.
 *
 * @module app/site-viewport
 */
import type { Viewport } from "next";

/**
 * Theme colour for light and dark schemes, the page backgrounds, and an
 * edge-to-edge page.
 *
 * `viewportFit: "cover"` lets the page draw under the notch and the home
 * indicator, in an installed window and in a Safari tab on a notched iPhone
 * alike (I-40 requirement 2.1). `globals.css` keeps the content clear: the
 * body pads by the side insets, each bar at the top or bottom edge pads by
 * that edge's inset with a `safe-*` utility, and an element fixed to the
 * viewport adds the side insets itself.
 */
export const SITE_VIEWPORT: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f7f7f5" },
    { media: "(prefers-color-scheme: dark)", color: "#0e0f10" },
  ],
  viewportFit: "cover",
};
