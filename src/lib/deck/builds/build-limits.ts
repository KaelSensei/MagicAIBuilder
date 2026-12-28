/**
 * The limits of a deck's builds. The first two are the technical guard of I-55 1.8, the same for
 * every account: never a plan limit (I-30 1.2).
 *
 * Deck building, data.
 *
 * @module deck/builds/build-limits
 */

/** Builds of one deck, the main build not counted. */
export const MAX_BUILDS_PER_DECK = 50;

/** Changes of one build; past it, a separate deck serves better. */
export const MAX_CHANGES_PER_BUILD = 150;

/** Copies of one line, as the main build's own editor allows. */
export const MAX_COPIES_PER_LINE = 99;

/** I-55 1.6. */
export const MAX_BUILD_NAME_LENGTH = 60;

/** I-55 1.6 asks for a "short" description: two or three sentences. */
export const MAX_BUILD_DESCRIPTION_LENGTH = 300;

/** Characters of a pasted list: 500 lines of a long name with its printing fit in it. */
export const MAX_PASTED_LIST_LENGTH = 40_000;

/** Edits of a build's cards in one request; the page sends the rest in the next one. */
export const MAX_EDITS_PER_WRITE = 50;

/**
 * Edits one press may make together, such as a saved list: each is about a line or a slot that
 * differs from the main build before it or after it.
 */
export const MAX_EDITS_TOGETHER = 2 * MAX_CHANGES_PER_BUILD;
