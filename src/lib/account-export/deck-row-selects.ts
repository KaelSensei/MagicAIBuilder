/**
 * The columns the account export reads of a deck and of what belongs to it: its
 * cards, its snapshots and its change sets (I-38 requirement 7).
 *
 * Identity context. The rule of `account-row-selects.ts` holds here: each select
 * names its columns, and no credential is among them.
 *
 * @module account-export/deck-row-selects
 */
import type { Prisma } from "@prisma/client";

/** A deck's own columns; its share token is a credential and stays out. */
export const DECK = {
  id: true,
  name: true,
  description: true,
  tags: true,
  format: true,
  targetBracket: true,
  manualBracket: true,
  budget: true,
  pairingType: true,
  isPublic: true,
  shareEnabled: true,
  seekingFeedback: true,
  feedbackQuestion: true,
  isAIGenerated: true,
  forkedFromDeckId: true,
  forkedFromDeckName: true,
  forkedFromUserName: true,
  folderId: true,
  theme: true,
  createdAt: true,
  updatedAt: true,
} as const satisfies Prisma.DeckSelect;

export const DECK_CARD = {
  deckId: true,
  scryfallId: true,
  name: true,
  quantity: true,
  zone: true,
  category: true,
  isCommander: true,
  isPartner: true,
  notes: true,
  printingSource: true,
} as const satisfies Prisma.DeckCardSelect;

export const SNAPSHOT = {
  id: true,
  deckId: true,
  name: true,
  commander: true,
  cardCount: true,
  cardList: true,
  createdAt: true,
} as const satisfies Prisma.DeckSnapshotSelect;

/** `inputsHash` and the deck versions are left out: they only stop a double write. */
export const CHANGE_SET = {
  id: true,
  deckId: true,
  kind: true,
  appliedAt: true,
  revertedAt: true,
  beforeSnapshotId: true,
  changeSet: true,
} as const satisfies Prisma.DeckChangeSetApplySelect;
