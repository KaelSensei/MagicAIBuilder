/**
 * The one cache tag of every cached public read, so that a hidden item leaves
 * them all at once instead of when they expire (I-38 requirement 3.1).
 *
 * Community context, moderation. One tag for all: decisions are rare, each
 * entry lives a minute, and one item can be in many (a player's name is on the
 * listing of every commander they play).
 *
 * @module community/moderation/public-cache
 */

/** Carried by every `unstable_cache` entry that holds players' content. */
export const PUBLIC_CONTENT_TAG = "public-content";
