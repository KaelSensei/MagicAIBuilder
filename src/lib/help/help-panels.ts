/**
 * The "What's this" panels (I-64 requirement 5.2): one per feature area that
 * has a page of its own.
 *
 * Site context, pure. To add one: name it here, write its title and its text
 * under `help.panel` in every language, and put `WhatsThisPanel` at the top of
 * its page.
 *
 * @module help/help-panels
 */

/**
 * Every panel. An account's dismissals are kept under these names: do not
 * rename one, or the players who dismissed it see it again.
 */
export const HELP_PANELS = ["api-keys", "collection"] as const;

/** The name of a panel. */
export type HelpPanelId = (typeof HELP_PANELS)[number];

/** The panels among `names`; a name the site no longer has is left out. */
export function helpPanelsAmong(
  names: readonly unknown[]
): readonly HelpPanelId[] {
  return HELP_PANELS.filter((panel) => names.includes(panel));
}
