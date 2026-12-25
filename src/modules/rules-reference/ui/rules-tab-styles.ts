/**
 * The look of the tabs the rules pages share: words on a hairline, with a 2 px
 * bar under the open one.
 *
 * Rules reference context, `ui/`. A plain module, not part of
 * `ReferenceListTabs`: the Comprehensive Rules page is a Server Component, and
 * a constant imported from a `"use client"` file reaches the server as a
 * reference instead of its value.
 *
 * @module rules-reference/ui/rules-tab-styles
 */

/**
 * The row. It wraps on a phone rather than scrolling sideways: a scrolled row
 * hid the open tab at 390 px when it came last.
 */
export const TAB_LIST_CLASS =
  "flex flex-wrap gap-x-6 border-b border-[var(--line)]";

/**
 * One tab. The 2 px bar under the open tab is the mark that does not rely on
 * colour. The deeper top padding makes the tab 44 px high on a touch screen
 * (I-117 requirement 6.1) and leaves the bar on the hairline.
 */
export const TAB_CLASS =
  "-mb-px flex shrink-0 items-baseline gap-1.5 border-b-2 pt-1 pb-2.5 [@media(pointer:coarse)]:pt-2.5 text-[0.9375rem] transition-colors";

/** The open tab. */
export const ACTIVE_TAB_CLASS =
  "border-[var(--text-primary)] text-[var(--text-primary)]";

/** A tab that leads elsewhere. */
export const INACTIVE_TAB_CLASS =
  "border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)]";
