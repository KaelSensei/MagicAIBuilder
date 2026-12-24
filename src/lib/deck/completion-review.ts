/**
 * What a completion becomes once the player swaps or skips some of its cards (I-76 slice 8,
 * requirements 7.1, 7.3 and 7.4).
 *
 * Deck building, pure, for the browser. The server picks once; from then on this module counts with
 * the engine's own functions: the reasons, the jobs, the figures and the basic lands. A slot offers
 * only what may be in the deck beside the cards of the other slots: a card they do not hold, within
 * the bracket's Game Changer limits. The other rules judge a card alone, and the server has applied
 * them, with the two-card combos, to every card it offers.
 *
 * Not responsible for: remembering the choices (`hooks/useCompletionReview.ts`) or what is already
 * written to the deck (`hooks/useCompletionWrites.ts`).
 *
 * @module deck/completion-review
 */
import type {
  CompletionAnswer,
  CompletionAnswerCard,
  CompletionAnswerLine,
} from "./completion-answer";
import {
  deckRolesOf,
  fillsOf,
  jobGaps,
  openJobs,
  rolesEntryOf,
  type FilledRole,
  type JobGap,
} from "./completion-jobs";
import {
  completionOutcomeOf,
  type CompletionOutcome,
} from "./completion-outcome";
import { ownedShareOf, type OwnedShare } from "./completion-owned-share";
import { gameChangerRefusal } from "./game-changer-room";
import { heldBasicRows } from "./held-basics";
import type { RoleShortfall } from "./propose-completion";
import type { DeckRoles } from "./role-targets";
import type { SlotRole } from "./slot-roles";
import type { Deck } from "./types";

/** What the player made of one slot. */
export interface SlotChoice {
  /** The printing the slot holds: its first pick or one of its alternatives. */
  readonly cardId: string;
  /** Left out of the deck for now; `cardId` is the card that would come back. */
  readonly isSkipped: boolean;
}

/** The slots the player changed, by the printing of their first pick. */
export type SlotChoices = ReadonlyMap<string, SlotChoice>;

/** A card of a slot, with the jobs it does there. */
export interface ReviewedCard extends CompletionAnswerCard {
  readonly fills: readonly FilledRole[];
}

/** One slot as the page shows it. */
export interface ReviewedSlot {
  /** The printing of its first pick, which names the slot whatever it holds. */
  readonly id: string;
  /** The name of its first pick. */
  readonly firstPick: string;
  /** The job it is for. */
  readonly job: SlotRole;
  readonly card: ReviewedCard;
  readonly isSkipped: boolean;
  /** Whether the other slots leave room for `card`; always true for a card that is not skipped. */
  readonly canPutBack: boolean;
  /** The other cards the slot may take now, best first. */
  readonly alternatives: readonly ReviewedCard[];
}

/** A job left short, and why; `yourChoice`: a swap or a skip left it so. */
export interface ReviewedShortfall extends Omit<RoleShortfall, "because"> {
  readonly because: RoleShortfall["because"] | "yourChoice";
}

/** The proposal with the player's choices. */
export interface CompletionReview
  extends
    CompletionOutcome,
    Pick<CompletionAnswer, "heldBasics" | "slotsLeft"> {
  readonly slots: readonly ReviewedSlot[];
  readonly shortfalls: readonly ReviewedShortfall[];
  /** The deck as it is, and with the cards kept; the basic lands to add are in neither (7.4). */
  readonly ownedShare: {
    readonly before: OwnedShare;
    readonly after: OwnedShare;
  };
}

/**
 * Counts the proposal again with the player's choices.
 *
 * @param answer - the server's proposal
 * @param choices - the slots changed; a choice that names a card its slot does not offer is ignored
 * @returns the slots and the completed deck; the server's own figures while nothing is changed
 */
export function reviewCompletion(
  answer: CompletionAnswer,
  choices: SlotChoices
): CompletionReview {
  const deck = deckOf(answer);
  const held = heldSlots(answer, choices);
  const slots = reviewedSlots(held, deck, answer);
  const ownedShare = {
    before: ownedShareOf(deck, answer.ownedCopies),
    after: ownedShareOf(withCards(deck, keptIn(held)), answer.ownedCopies),
  };
  return held.some(isChanged)
    ? { ...changedDeck(answer, deck, held), slots, ownedShare }
    : {
        ...answer,
        ownedShare,
        // The server's own reasons, for the cards it picked.
        slots: slots.map((slot, index) => ({
          ...slot,
          card: answer.lines[index] ?? slot.card,
        })),
      };
}

/** The answered deck as the counting functions take one; none of them reads its dates. */
const deckOf = ({ deck }: CompletionAnswer): Deck => ({
  ...deck,
  createdAt: new Date(0),
  updatedAt: new Date(0),
});

/** A slot, the card it holds, and every card it may hold, best first. */
interface HeldSlot {
  readonly line: CompletionAnswerLine;
  readonly options: readonly CompletionAnswerCard[];
  readonly card: CompletionAnswerCard;
  readonly isSkipped: boolean;
}

function heldSlots(
  { lines, alternativeCards }: CompletionAnswer,
  choices: SlotChoices
): readonly HeldSlot[] {
  const byId = new Map(alternativeCards.map((card) => [card.scryfallId, card]));
  return lines.map((line) => {
    const options = [
      line,
      ...line.alternatives.flatMap((id) => byId.get(id) ?? []),
    ];
    const choice = choices.get(line.scryfallId);
    const card = options.find(
      ({ scryfallId }) => scryfallId === choice?.cardId
    );
    return card === undefined || choice === undefined
      ? { line, options, card: line, isSkipped: false }
      : { line, options, card, isSkipped: choice.isSkipped };
  });
}

const isChanged = ({ line, card, isSkipped }: HeldSlot): boolean =>
  isSkipped || card !== line;

const keptIn = (held: readonly HeldSlot[]): readonly CompletionAnswerCard[] =>
  held.filter(({ isSkipped }) => !isSkipped).map(({ card }) => card);

const withCards = (
  deck: Deck,
  cards: readonly CompletionAnswerCard[]
): Deck => ({
  ...deck,
  cards: [...deck.cards, ...cards.map(({ row }) => row)],
});

function reviewedSlots(
  held: readonly HeldSlot[],
  deck: Deck,
  { bracket }: Pick<CompletionAnswer, "bracket">
): readonly ReviewedSlot[] {
  // The counts as the slots above leave them (7.3).
  let roles: DeckRoles = deckRolesOf(deck);
  return held.map((slot) => {
    const { line, options, card, isSkipped } = slot;
    const others = keptIn(held.filter((other) => other !== slot));
    const fits = roomBeside(others, deck, bracket);
    const gaps = jobGaps(roles, bracket);
    const reviewed = (option: CompletionAnswerCard): ReviewedCard => ({
      ...option,
      fills: reasonsOf(option, gaps),
    });
    if (!isSkipped) {
      roles = { ...roles, cards: [...roles.cards, rolesEntryOf(card.row)] };
    }
    return {
      id: line.scryfallId,
      firstPick: line.name,
      job: line.job,
      card: reviewed(card),
      isSkipped,
      canPutBack: !isSkipped || fits(card),
      alternatives: options
        .filter((option) => option !== card && fits(option))
        .map(reviewed),
    };
  });
}

/** Whether a card may join the deck beside the cards of the other slots. */
function roomBeside(
  others: readonly CompletionAnswerCard[],
  deck: Deck,
  bracket: CompletionAnswer["bracket"]
): (card: CompletionAnswerCard) => boolean {
  const taken = new Set(others.map(({ scryfallId }) => scryfallId));
  const completed = withCards(deck, others);
  return ({ scryfallId, row }) =>
    !taken.has(scryfallId) &&
    gameChangerRefusal(row, completed, bracket) === null;
}

/** The missing jobs a card does, or, when a swap above has filled them all, the jobs it adds to. */
function reasonsOf(
  { jobs }: CompletionAnswerCard,
  gaps: readonly JobGap[]
): readonly FilledRole[] {
  const missing = fillsOf(jobs, openJobs(gaps));
  return missing.length > 0 ? missing : fillsOf(jobs, gaps);
}

/** The completed deck, counted again. */
function changedDeck(
  answer: CompletionAnswer,
  deck: Deck,
  held: readonly HeldSlot[]
): Omit<CompletionReview, "slots" | "ownedShare"> {
  const { bracket, landSlots } = answer;
  const kept = keptIn(held);
  const skipped = held.length - kept.length;
  const outcome = completionOutcomeOf({
    deck,
    projected: withCards(deck, kept),
    bracket,
    landSlots,
  });
  return {
    ...outcome,
    heldBasics: heldBasicRows(deck.cards, outcome.basicLands.basics),
    slotsLeft: answer.slotsLeft + skipped,
    shortfalls: shortfallsOf(outcome.meter, answer.shortfalls, skipped > 0),
  };
}

/** The server's reason holds as long as the job lacks no more cards than it said. */
function shortfallsOf(
  meter: CompletionOutcome["meter"],
  answered: readonly RoleShortfall[],
  hasSkips: boolean
): readonly ReviewedShortfall[] {
  const known = new Map(
    answered.map((shortfall) => [shortfall.role, shortfall])
  );
  return meter
    .filter(({ after, min }) => after < min)
    .map(({ role, after, min }) => {
      const missing = min - after;
      const before = known.get(role);
      // A skipped slot is open again, so "no slot left" is no longer true.
      const holds =
        before !== undefined &&
        missing <= before.missing &&
        !(hasSkips && before.because === "noSlot");
      return { role, missing, because: holds ? before.because : "yourChoice" };
    });
}
