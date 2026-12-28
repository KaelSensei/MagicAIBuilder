"use client";
/**
 * The line a removed card leaves where it stood, with the button that puts it back.
 *
 * Collection context (ui). It takes the focus, since the button pressed has left, and stays until
 * another card is removed: undoing is not a race against a clock.
 *
 * @module components/collection/wanted/RemovedCard
 */
import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { WantedRefusal } from "@/lib/collection/wanted/wanted-list-requests";

interface RemovedCardProps {
  readonly name: string;
  /** Puts the card back. @returns why not, or null once this line has left */
  readonly onUndo: () => Promise<WantedRefusal | null>;
}

export function RemovedCard({ name, onUndo }: RemovedCardProps) {
  const t = useTranslations("collection.wanted");
  const [refusal, setRefusal] = useState<WantedRefusal | null>(null);
  const isUndoing = useRef(false);
  const button = useRef<HTMLButtonElement>(null);
  useEffect(() => button.current?.focus(), []);

  const undo = async () => {
    if (isUndoing.current) return;
    isUndoing.current = true;
    setRefusal(null);
    setRefusal(await onUndo());
    isUndoing.current = false;
  };

  return (
    <div className="flex flex-wrap items-center gap-3 text-sm text-[var(--text-secondary)]">
      <p className="min-w-0 break-words">{t("removed", { name })}</p>
      <Button
        ref={button}
        variant="secondary"
        aria-label={t("undoNamed", { name })}
        onClick={() => void undo()}
      >
        {t("undo")}
      </Button>
      {refusal && (
        <ErrorLine className="basis-full text-sm">
          {t(`refused.${refusal}`)}
        </ErrorLine>
      )}
    </div>
  );
}
