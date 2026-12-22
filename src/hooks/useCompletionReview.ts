"use client";
/**
 * Remembers what the player made of a completion's slots, and gives the proposal counted again with
 * it (I-76 slice 8).
 *
 * Deck building (client). It keeps the choices only; `reviewCompletion` counts, and nothing here
 * asks the server or writes to the deck.
 *
 * @module hooks/useCompletionReview
 */
import { useMemo, useState } from "react";
import type { CompletionAnswer } from "@/lib/deck/completion-answer";
import { withRoleFilled } from "@/lib/deck/completion-fill-role";
import {
  reviewCompletion,
  type CompletionReview,
  type SlotChoice,
  type SlotChoices,
} from "@/lib/deck/completion-review";
import type { SlotRole } from "@/lib/deck/slot-roles";

/** The proposal as it stands, and what the player can change in it. */
export interface CompletionChoices {
  readonly review: CompletionReview;
  /** @param slotId - the slot (`ReviewedSlot.id`) */
  readonly choose: (slotId: string, choice: SlotChoice) => void;
  /** Fills the slots skipped for a job (7.2). */
  readonly fillRole: (job: SlotRole) => void;
}

/**
 * @param answer - the proposal shown; a new one needs a new mount, with no choice made yet
 */
export function useCompletionReview(
  answer: CompletionAnswer
): CompletionChoices {
  const [choices, setChoices] = useState<SlotChoices>(new Map());
  const review = useMemo(
    () => reviewCompletion(answer, choices),
    [answer, choices]
  );
  return {
    review,
    choose: (slotId, choice) =>
      setChoices((before) => new Map(before).set(slotId, choice)),
    fillRole: (job) =>
      setChoices((before) => withRoleFilled(answer, before, job)),
  };
}
