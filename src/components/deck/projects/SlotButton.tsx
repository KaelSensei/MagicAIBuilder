"use client";
/**
 * A quiet button of a slot, which also says for a screen reader what it is about.
 *
 * Deck building context (ui).
 *
 * @module components/deck/projects/SlotButton
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";

interface SlotButtonProps {
  readonly label: string;
  /** The slot or the deck the button acts on: every slot has the same buttons. */
  readonly about: string;
  /** A decision waits for its answer. */
  readonly busy: boolean;
  readonly onPress: () => void;
}

export function SlotButton({ label, about, busy, onPress }: SlotButtonProps) {
  const t = useTranslations("projects.slot");
  return (
    <Button
      variant="ghost"
      aria-label={t("named", { action: label, slot: about })}
      // Not `disabled`: the browser would take the focus off the button just pressed.
      aria-disabled={busy}
      onClick={onPress}
    >
      {label}
    </Button>
  );
}
