import type { Prisma } from "@prisma/client";
import { PUBLIC_AUTHOR_SELECT } from "@/lib/community/moderation/public-content";

/**
 * The columns of a deck that anyone may read once its owner makes it public.
 *
 * This is an allowlist on purpose. `GET /api/deck/[id]` is unauthenticated,
 * and it used to load the whole row and strip the one column it remembered to
 * strip — so the owner's folder, budget, tags, bracket override, sharing
 * setting and every card's private notes went to any visitor, and so would
 * every column added to `Deck` or `DeckCard` later. A field reaches a visitor
 * only when a public surface renders it and it is listed here.
 *
 * Read today by the public deck page (`/deck/[id]`: header, creation and
 * update dates, primer, fork attribution, focused-feedback request, card
 * list, export, metadata) and its table view (`/deck/[id]/table`), by the
 * community deck comparison (cards matched by Scryfall id, compared by mana
 * value, price, colour identity and role), and, widened by
 * {@link FORK_SOURCE_SELECT}, by a fork.
 */

/**
 * The author byline on a public deck: never the email or any account field. A
 * reader masks a hidden profile with it (`publicAuthorOf`).
 */
export const PUBLIC_DECK_AUTHOR_SELECT = {
  id: true,
  ...PUBLIC_AUTHOR_SELECT,
} as const satisfies Prisma.UserSelect;

/**
 * Card columns a public surface renders; owner notes are deliberately absent.
 * The zone is public (the share page and the builder show it) and keeps the
 * sideboard and the maybeboard out of the public card count.
 */
export const PUBLIC_DECK_CARD_SELECT = {
  id: true,
  scryfallId: true,
  name: true,
  manaCost: true,
  cmc: true,
  colorIdentity: true,
  price: true,
  imageUri: true,
  artCropUri: true,
  category: true,
  quantity: true,
  isCommander: true,
  isPartner: true,
  isGameChanger: true,
  zone: true,
} as const satisfies Prisma.DeckCardSelect;

/**
 * Deck columns a public surface renders, with its author and every card row.
 *
 * The two dates are the stored ones, shown on the page so a visitor can judge
 * whether the list is current (I-92: a date shown is the one stored, never a
 * guess). Community discovery already reads public decks' update dates.
 */
export const PUBLIC_DECK_SELECT = {
  id: true,
  name: true,
  description: true,
  format: true,
  targetBracket: true,
  isAIGenerated: true,
  seekingFeedback: true,
  feedbackQuestion: true,
  forkedFromDeckId: true,
  forkedFromDeckName: true,
  forkedFromUserName: true,
  createdAt: true,
  updatedAt: true,
  user: { select: PUBLIC_DECK_AUTHOR_SELECT },
  cards: { select: PUBLIC_DECK_CARD_SELECT },
} as const satisfies Prisma.DeckSelect;

/**
 * A deck row read through {@link PUBLIC_DECK_SELECT}. Its two dates are
 * `Date`s, which JSON turns into ISO strings, so viewers receive the
 * `PublicDeck` shape (`@/lib/deck/public-deck`) instead.
 */
export type PublicDeckRecord = Prisma.DeckGetPayload<{
  select: typeof PUBLIC_DECK_SELECT;
}>;

/**
 * Card columns a fork copies: the public ones, plus what the copy needs to
 * work as a deck of its own: the Scryfall card text the builder reads, and the
 * euro price beside the dollar one, which no public surface shows (I-96). None
 * of it belongs to the owner. The owner's notes stay out. `printingSource` can
 * tell what the owner owns, so the fork reads it to translate it
 * (`forkedPrintingSource`) and no public surface selects it.
 */
const FORK_SOURCE_CARD_SELECT = {
  ...PUBLIC_DECK_CARD_SELECT,
  typeLine: true,
  oracleText: true,
  power: true,
  toughness: true,
  isBanned: true,
  priceEur: true,
  printingSource: true,
} as const satisfies Prisma.DeckCardSelect;

/**
 * Deck columns `POST /api/decks/[id]/fork` reads from a public source: the
 * public ones, plus the command-zone slots that keep the copy's commander,
 * partner and companion. The owner's budget, bracket override, tags, folder
 * and sharing settings are not read, so a fork can neither copy nor return
 * them. The source's dates are read but not copied: the fork route names the
 * fields it copies, so a fork gets dates of its own.
 */
export const FORK_SOURCE_SELECT = {
  ...PUBLIC_DECK_SELECT,
  commanderId: true,
  commanderName: true,
  partnerId: true,
  companionId: true,
  pairingType: true,
  cards: { select: FORK_SOURCE_CARD_SELECT },
} as const satisfies Prisma.DeckSelect;
