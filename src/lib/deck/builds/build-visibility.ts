/**
 * Who sees a build of a deck (I-55 9.1).
 *
 * Deck building, pure. A shown build follows its deck: visitors read it on the public page while
 * the deck is public, and holders of the share link while the link works. Nobody but the owner
 * reads one of a private deck without a link, or of a deck a moderator hid.
 *
 * @module deck/builds/build-visibility
 */

/** `private`, as every build starts: its owner alone. `withDeck`: whoever may read its deck. */
export const BUILD_VISIBILITIES = ["private", "withDeck"] as const;

/** One of {@link BUILD_VISIBILITIES}. */
export type BuildVisibility = (typeof BUILD_VISIBILITIES)[number];

/** The one value a public read of a build may ask for. */
export const SHOWN_WITH_DECK = "withDeck" satisfies BuildVisibility;
