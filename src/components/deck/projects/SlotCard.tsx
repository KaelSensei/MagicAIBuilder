"use client";
/**
 * One slot of a project: its identity in symbols and words, its state in words, the deck or the plan
 * it holds, and what the player can decide.
 *
 * Deck building context (ui).
 *
 * @module components/deck/projects/SlotCard
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ManaCostDisplay } from "@/components/card/ManaSymbol";
import { Button } from "@/components/ui/Button";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { cn } from "@/components/ui/utils";
import type { DecideSlot } from "@/hooks/useDeckProjects";
import type { SlotView } from "@/lib/deck/projects/project-view";
import { BuiltSlot } from "./BuiltSlot";
import { PlanDialog } from "./PlanDialog";
import { SlotButton } from "./SlotButton";
import { useSlotActions } from "./use-slot-actions";

interface SlotCardProps {
  readonly slot: SlotView;
  readonly onDecide: DecideSlot;
  readonly onSay: (sentence: string) => void;
}

/** The slot's key is its identity's letters, "C" for colourless: a mana cost once in braces. */
const symbolsOf = (key: string) => key.replaceAll(/./g, "{$&}");

export function SlotCard({ slot, onDecide, onSay }: SlotCardProps) {
  const t = useTranslations("projects");
  const actions = useSlotActions({ slot, onDecide, onSay });
  const [isPlanning, setIsPlanning] = useState(false);
  const { busy, words } = actions;
  const plan = slot.state === "planned" ? slot.plan : null;
  const isOpenToPlans = slot.state === "planned" || slot.state === "empty";
  const isSkipped = slot.state === "skipped";

  return (
    <li
      className={cn(
        cardSurfaceClassName,
        "flex min-w-0 flex-col gap-3 p-4 [overflow-wrap:anywhere]"
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <h2
          ref={actions.heading}
          tabIndex={-1}
          className="min-w-0 text-sm font-semibold text-[var(--text-primary)]"
        >
          <span aria-hidden="true" className="mr-2 inline-flex align-middle">
            <ManaCostDisplay manaCost={symbolsOf(slot.key)} />
          </span>
          {words}
        </h2>
        <p className="shrink-0 text-xs font-medium">
          {t(`state.${slot.state}`)}
        </p>
      </div>
      {slot.state === "built" && <BuiltSlot slot={slot} actions={actions} />}
      {plan && (
        <div className="space-y-1">
          <p className="text-[var(--text-primary)]">{plan.commanderName}</p>
          {plan.note && <p>{plan.note}</p>}
        </div>
      )}
      <div className="mt-auto flex flex-wrap gap-2">
        {/* One button for both words: the keyboard comes back to it when the dialog closes. */}
        {isOpenToPlans && (
          <Button
            variant="secondary"
            aria-label={t("slot.named", {
              action: t(plan ? "slot.changePlan" : "slot.plan"),
              slot: words,
            })}
            onClick={() => setIsPlanning(true)}
          >
            {t(plan ? "slot.changePlan" : "slot.plan")}
          </Button>
        )}
        {plan && (
          <SlotButton
            label={t("slot.dropPlan")}
            about={words}
            busy={busy}
            onPress={actions.dropPlan}
          />
        )}
        <SlotButton
          label={t(isSkipped ? "slot.unskip" : "slot.skip")}
          about={words}
          busy={busy}
          onPress={() => actions.skip(!isSkipped)}
        />
      </div>
      <PlanDialog
        open={isPlanning}
        identity={slot.identity}
        plan={plan}
        onPlan={actions.plan}
        onClose={() => setIsPlanning(false)}
      />
    </li>
  );
}
