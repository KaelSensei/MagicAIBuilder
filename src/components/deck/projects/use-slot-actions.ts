"use client";
/**
 * What the player does to one slot: the request, what a screen reader hears once it is confirmed,
 * and where the keyboard goes when the button pressed has left.
 *
 * Deck building context (ui). A refusal leaves the slot as the server last confirmed it, and a toast
 * says why; the plan's own dialog says it instead when it is open.
 *
 * @module components/deck/projects/use-slot-actions
 */
import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import type { DecideSlot } from "@/hooks/useDeckProjects";
import { useToastStore } from "@/hooks/useToast";
import type {
  PlanRequest,
  SlotRequest,
} from "@/lib/deck/projects/slot-changes";
import type { ProjectRefusal } from "@/lib/deck/projects/project-requests";
import type { SlotDeck, SlotView } from "@/lib/deck/projects/project-view";
import { useIdentityWords, useRefusalWords } from "./use-project-words";

interface SlotActionsInput {
  readonly slot: SlotView;
  readonly onDecide: DecideSlot;
  /** Says a sentence in the page's live region. */
  readonly onSay: (sentence: string) => void;
}

/** @returns the slot's actions, `busy` while one waits, and the heading that takes the keyboard */
export function useSlotActions({ slot, onDecide, onSay }: SlotActionsInput) {
  const t = useTranslations("projects.said");
  const refusalWords = useRefusalWords();
  const words = useIdentityWords()(slot.identity);
  const heading = useRef<HTMLHeadingElement>(null);
  const [busy, setBusy] = useState(false);

  /** Sends a decision whose button leaves the page once it is confirmed, unless `stays`. */
  const press = async (
    request: SlotRequest,
    sentence: string,
    stays = false
  ) => {
    if (busy) return;
    setBusy(true);
    const pressed = document.activeElement;
    const refusal = await onDecide(slot.key, request);
    setBusy(false);
    if (refusal) {
      const why = refusalWords(refusal, slot.identity);
      useToastStore.getState().add("error", `${words} — ${why}`);
      return;
    }
    onSay(sentence);
    // Unless the player has moved on since.
    if (!stays && document.activeElement === pressed) heading.current?.focus();
  };

  return {
    words,
    heading,
    busy,
    pin: ({ id, name }: SlotDeck) =>
      void press(
        { kind: "pin", deckId: id },
        t("pin", { deck: name, slot: words })
      ),
    unpin: () =>
      void press({ kind: "pin", deckId: null }, t("unpin", { slot: words })),
    dropPlan: () =>
      void press({ kind: "plan", plan: null }, t("dropPlan", { slot: words })),
    skip: (skipped: boolean) =>
      void press(
        { kind: "skip", skipped },
        t(skipped ? "skip" : "unskip", { slot: words }),
        true
      ),
    /** @returns why the plan was refused, for the dialog to say */
    plan: async (plan: PlanRequest): Promise<ProjectRefusal | null> => {
      const refusal = await onDecide(slot.key, { kind: "plan", plan });
      if (!refusal) onSay(t("plan", { slot: words }));
      return refusal;
    },
  };
}
