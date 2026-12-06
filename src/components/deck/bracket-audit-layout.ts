/**
 * The layout the bracket audit's label–value lists share (I-77 slice 2,
 * requirement 2.7: the audit reads at 360 px).
 *
 * Deck building (ui). On a narrow audit each label sits above its value: on
 * a 360 px phone in French, a label such as "Valeur de mana moyenne" beside
 * its value left the value a sliver. From 28rem of audit body (`@md`, a
 * container query on the body, so the dialog's width decides, not the
 * screen's) they sit side by side.
 *
 * @module deck/bracket-audit-layout
 */

/** The class the audit body carries, so the lists inside query its width. */
export const AUDIT_BODY_CONTAINER = "@container";

/** The class of every label–value list (`dl`) in the audit. */
export const AUDIT_PAIRS_CLASS =
  "grid grid-cols-1 gap-x-3 gap-y-1 @md:grid-cols-[auto_minmax(0,1fr)]";
