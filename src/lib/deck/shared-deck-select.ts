import type { Prisma } from "@prisma/client";

/**
 * The columns of a deck that the holder of its share link may read.
 *
 * A share token is a capability: `GET /api/share/[token]` opens the deck
 * behind it, public or private, while sharing stays enabled. The route used to
 * load the whole row and strip only `shareToken`, so a link holder also got
 * the owner's id, folder, tags, bracket override and every card's private
 * notes — and would have got any column added to `Deck` or `DeckCard` later.
 * A field reaches a link holder only when the share page renders it and it is
 * listed here.
 *
 * Read today by `/share/[token]`: the page metadata (title, description,
 * OpenGraph image) and `ShareDeckView` (header, command zone, card list, stats
 * panel, mana curve and its card lists, colour distribution, fork
 * button). Its table view (`/share/[token]/table`) shows a part of the same.
 *
 * Compared with `PUBLIC_DECK_SELECT` (the public deck page), this list:
 * - adds deck `budget`: the stats panel shows the budget row when it is set;
 * - adds card `typeLine` and `zone`, which the mana curve, the card count and
 *   the stats panel read;
 * - leaves out `user`, `description`, `isAIGenerated`, `seekingFeedback`,
 *   `feedbackQuestion`, the `forkedFrom*` attribution and card `scryfallId`
 *   and `price`, because the share page renders none of them. For a private
 *   deck that also keeps the owner's identity off the link. The page's export
 *   says which files that rules out (`viewerExportOffer`): those that need
 *   each card's printing.
 */

/**
 * Card columns the share page renders; owner notes are deliberately absent.
 * `zone` is read by the page metadata, which counts the deck's cards as the
 * editor does (`countStoredCardCopies`): the sideboard and the maybeboard stay
 * out. A zone belongs to the deck, not to its owner, as the fork's select
 * also holds. The mana curve reads `zone` too, and `typeLine` to split each
 * bar into permanents and spells and to print it in a bar's card list
 * (I-37); a type line is printed card text, as on the public deck page. The
 * stats panel and the colour bar read both, to count the played cards and
 * their lands as the builder does (`sharedDeckCounts`).
 */
const SHARED_DECK_CARD_SELECT = {
  id: true,
  name: true,
  manaCost: true,
  cmc: true,
  typeLine: true,
  colorIdentity: true,
  imageUri: true,
  artCropUri: true,
  category: true,
  quantity: true,
  isCommander: true,
  isPartner: true,
  isGameChanger: true,
  zone: true,
} as const satisfies Prisma.DeckCardSelect;

/** Deck columns the share page renders, with every card row; `id` feeds the fork button. */
export const SHARED_DECK_SELECT = {
  id: true,
  name: true,
  format: true,
  targetBracket: true,
  budget: true,
  cards: { select: SHARED_DECK_CARD_SELECT },
} as const satisfies Prisma.DeckSelect;

/** A deck row read through {@link SHARED_DECK_SELECT}; it has no `Date`, so it is also its JSON. */
export type SharedDeckRecord = Prisma.DeckGetPayload<{
  select: typeof SHARED_DECK_SELECT;
}>;
