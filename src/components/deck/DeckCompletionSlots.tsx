"use client";
/**
 * The slots of the completion page, grouped by the job each is for, with the button that fills a job
 * again once the player has skipped some of its cards (I-76 requirements 7.1 and 7.2).
 *
 * Deck building (ui). The groups come in the order the proposal first needed them. "Fill this role"
 * changes the proposal on screen and writes nothing.
 *
 * @module deck/DeckCompletionSlots
 */
import { useTranslations } from "next-intl";
import { useRef } from "react";
import { Button } from "@/components/ui/Button";
import type { CompletionChoices } from "@/hooks/useCompletionReview";
import {
  useCompletionWriteTurn,
  type CompletionProgress,
} from "@/hooks/useCompletionWrites";
import { cardToPutBack } from "@/lib/deck/completion-fill-role";
import type { ReviewedSlot } from "@/lib/deck/completion-review";
import type { SlotRole } from "@/lib/deck/slot-roles";
import { DeckCompletionLine } from "./DeckCompletionLine";

interface DeckCompletionSlotsProps {
  readonly deckId: string;
  readonly choices: CompletionChoices;
  readonly progress: Pick<CompletionProgress, "isAdded" | "onAdded">;
}

/** One group per job. */
export function DeckCompletionSlots(props: DeckCompletionSlotsProps) {
  const t = useTranslations("deck.completion");
  const { slots } = props.choices.review;
  const jobs = [...new Set(slots.map(({ job }) => job))];
  return (
    <ul aria-label={t("lines")} className="space-y-6">
      {jobs.map((job) => (
        <JobSlots
          key={job}
          {...props}
          job={job}
          slots={slots.filter((slot) => slot.job === job)}
        />
      ))}
    </ul>
  );
}

interface JobSlotsProps extends DeckCompletionSlotsProps {
  readonly job: SlotRole;
  readonly slots: readonly ReviewedSlot[];
}

function JobSlots({
  deckId,
  choices: { choose, fillRole },
  progress: { isAdded, onAdded },
  job,
  slots,
}: JobSlotsProps) {
  const t = useTranslations("deck.completion");
  const title = useRef<HTMLHeadingElement>(null);
  const { isBusy, whenIdle } = useCompletionWriteTurn(deckId);
  const role = t(`roles.${job}`);
  const canFill = slots.some(
    (slot) => slot.isSkipped && cardToPutBack(slot) !== undefined
  );
  const fill = () => {
    fillRole(job);
    // The button leaves with the last skipped slot.
    title.current?.focus();
  };
  return (
    <li className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 ref={title} tabIndex={-1} className="font-semibold">
          {role}
        </h2>
        {canFill && (
          <Button
            variant="secondary"
            aria-disabled={isBusy}
            className="aria-disabled:cursor-not-allowed aria-disabled:opacity-50 [@media(pointer:coarse)]:min-h-11"
            onClick={() => whenIdle(fill)}
          >
            {t("fillRole", { role })}
          </Button>
        )}
      </div>
      <ul aria-label={role} className="space-y-3">
        {slots.map((slot) => (
          <DeckCompletionLine
            key={slot.id}
            deckId={deckId}
            slot={slot}
            isAdded={isAdded(slot.card.scryfallId)}
            onAdded={onAdded}
            onChoose={(choice) => choose(slot.id, choice)}
          />
        ))}
      </ul>
    </li>
  );
}
