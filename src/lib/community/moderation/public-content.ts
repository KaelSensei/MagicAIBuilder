/**
 * What "public" means once a moderator can hide an item: the one place every
 * public read takes its filter from (I-38 requirement 3.1).
 *
 * Community context, moderation. A `where` spreads one of the filters below; a
 * row already read goes through {@link publicVisibilityOf} or
 * {@link publicNameOf}. `public-surfaces.test.ts` lists every file that reads
 * these tables and fails for a new one that does neither.
 * Not responsible for: what the owner of a hidden item still sees, which each
 * reader decides on the owner's id.
 *
 * @module community/moderation/public-content
 */
import type { Prisma } from "@prisma/client";

/** The state every item starts in. */
export const VISIBLE = "visible";
/** The state a moderator's decision puts an item in; only its author sees it. */
export const HIDDEN = "hidden";

/** The two values of every `moderationState` column. */
export type ModerationState = typeof VISIBLE | typeof HIDDEN;

/** A deck its owner made public and no moderator hid. */
export const PUBLIC_DECK = {
  isPublic: true,
  moderationState: VISIBLE,
} as const satisfies Prisma.DeckWhereInput;

/** A deck whose share link opens: a hidden deck's link opens nothing. */
export const SHARED_DECK = {
  shareEnabled: true,
  moderationState: VISIBLE,
} as const satisfies Prisma.DeckWhereInput;

/** A card package its author published and no moderator hid. */
export const PUBLIC_PACKAGE = {
  isPublic: true,
  moderationState: VISIBLE,
} as const satisfies Prisma.CardPackageWhereInput;

/** A profile no moderator hid; add the username filter to it. */
export const PUBLIC_PROFILE = {
  moderationState: VISIBLE,
} as const satisfies Prisma.UserWhereInput;

/** The columns an author's name line needs, for {@link publicNameOf}. */
export const PUBLIC_NAME_SELECT = {
  name: true,
  username: true,
  moderationState: true,
} as const satisfies Prisma.UserSelect;

/** The columns an author chip needs, for {@link publicAuthorOf}. */
export const PUBLIC_AUTHOR_SELECT = {
  ...PUBLIC_NAME_SELECT,
  image: true,
} as const satisfies Prisma.UserSelect;

/** Whether a moderator hid the row. */
export function isHidden(row: { readonly moderationState: string }): boolean {
  return row.moderationState === HIDDEN;
}

/**
 * The owner's two switches as the public meets them: both off while the deck is
 * hidden, so every rule written on them refuses a hidden deck as a private one.
 */
export function publicVisibilityOf(deck: {
  readonly isPublic: boolean;
  readonly shareEnabled: boolean;
  readonly moderationState: string;
}): { readonly isPublic: boolean; readonly shareEnabled: boolean } {
  return isHidden(deck)
    ? { isPublic: false, shareEnabled: false }
    : { isPublic: deck.isPublic, shareEnabled: deck.shareEnabled };
}

/** An author's name line. */
export interface PublicName {
  readonly name: string | null;
  readonly username: string | null;
}

/** An author as a chip shows them. */
export interface PublicAuthor extends PublicName {
  readonly image: string | null;
}

/**
 * The author's name as the public reads it. A hidden profile leaves none on the
 * decks and comments either: the name is what the profile says.
 */
export function publicNameOf(
  author: PublicName & { readonly moderationState: string }
): PublicName {
  return isHidden(author)
    ? { name: null, username: null }
    : { name: author.name, username: author.username };
}

/** {@link publicNameOf}, with the picture under the same rule. */
export function publicAuthorOf(
  author: PublicAuthor & { readonly moderationState: string }
): PublicAuthor {
  return {
    ...publicNameOf(author),
    image: isHidden(author) ? null : author.image,
  };
}

/**
 * Whether the viewer reads this deck only because it is theirs: private, or
 * hidden. Only the owner's view of a deck carries the two columns, so a page
 * announces no public address (embed, oEmbed) for one that answers 404.
 */
export function isShownToOwnerAlone(deck: object): boolean {
  if ("isPublic" in deck && deck.isPublic === false) return true;
  return "moderationState" in deck && deck.moderationState === HIDDEN;
}
