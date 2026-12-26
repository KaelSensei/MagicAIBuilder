"use client";
/**
 * Asks whether the player owns a second box, when their collection already
 * holds the whole first one (I-17, "I bought this precon").
 *
 * It stands in the page, under the button that asked, rather than in a dialog:
 * the page's first load carries no dialog code.
 *
 * @module precon/SecondBoxQuestion
 */
import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";

interface SecondBoxQuestionProps {
  /** The precon's name. */
  readonly name: string;
  /** Cards in the box. */
  readonly count: number;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
}

/** Opens on Cancel, the answer that changes nothing. */
export function SecondBoxQuestion({
  name,
  count,
  onConfirm,
  onCancel,
}: SecondBoxQuestionProps) {
  const t = useTranslations("precon.bought");
  const tDialogs = useTranslations("dialogs");
  const titleId = useId();
  const textId = useId();
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);

  return (
    <fieldset
      aria-labelledby={titleId}
      aria-describedby={textId}
      className="mt-3 min-w-0 rounded-[var(--radius-control)] border border-[var(--line)] p-3"
    >
      <p
        id={titleId}
        className="text-sm font-semibold text-[var(--text-primary)]"
      >
        {t("secondTitle")}
      </p>
      <p id={textId} className="mt-1 text-xs text-[var(--text-secondary)]">
        {t("secondText", { name, count })}
      </p>
      <Button
        variant="secondary"
        onClick={onConfirm}
        className={cn("mt-3 w-full", TOUCH_MIN_HEIGHT)}
      >
        {t("secondConfirm")}
      </Button>
      <Button
        ref={cancel}
        variant="ghost"
        aria-describedby={textId}
        onClick={onCancel}
        className={cn("mt-1 w-full", TOUCH_MIN_HEIGHT)}
      >
        {tDialogs("cancel")}
      </Button>
    </fieldset>
  );
}
