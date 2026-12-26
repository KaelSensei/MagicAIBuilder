"use client";
/**
 * The button that opens a precon as the player's own deck, with what it does
 * said below it (I-17 slice 2).
 *
 * @module precon/OpenPreconButton
 */
import { useId } from "react";
import { CopyPlus } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useOpenPrecon, type OpenablePrecon } from "@/hooks/useOpenPrecon";

/** Opens a copy in one press; it keeps the focus while the deck is on its way. */
export function OpenPreconButton({ summary, list }: OpenablePrecon) {
  const t = useTranslations("precon.deck");
  const noteId = useId();
  const { isOpening, open } = useOpenPrecon({ summary, list });
  return (
    <>
      <Button
        aria-describedby={noteId}
        aria-disabled={isOpening}
        onClick={() => void open()}
        className={cn("w-full", TOUCH_MIN_HEIGHT)}
      >
        <CopyPlus className="h-4 w-4 shrink-0" aria-hidden="true" />
        {t(isOpening ? "opening" : "open")}
      </Button>
      <p id={noteId} className="mt-2 text-xs text-[var(--text-secondary)]">
        {t("openNote")}
      </p>
    </>
  );
}
