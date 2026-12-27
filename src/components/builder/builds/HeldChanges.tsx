"use client";
/**
 * The changes the main build overtook (I-55 4.2): what the build asked for, what the main build has
 * now, and the choice to keep the main build's.
 *
 * Deck building (ui), loaded with `BuildScreen`. Not responsible for: keeping the player's own
 * against the new main build, which is the review of I-55 slice 6.
 *
 * @module builder/builds/HeldChanges
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { HeldChange } from "@/lib/deck/builds/build-view";
import { FOCUS_PLACE } from "./use-focus-in-place";
import { heldKey, useHeldText } from "./use-held-text";

/** Props of {@link HeldChanges}. */
export interface HeldChangesProps {
  readonly held: readonly HeldChange[];
  readonly onDrop: (held: HeldChange) => void;
}

/** Nothing while every change stands. Dropping one cannot be undone, so it is asked first. */
export function HeldChanges({ held, onDrop }: HeldChangesProps) {
  const t = useTranslations("builder.builds");
  const { nameOf, inWords } = useHeldText();
  const [asked, setAsked] = useState<HeldChange | null>(null);

  if (held.length === 0) return null;
  return (
    <section className="space-y-2 rounded-[var(--radius-control)] border border-[var(--tone-warning-border)] p-3">
      <h2
        tabIndex={-1}
        className="flex items-center gap-2 font-semibold"
        {...FOCUS_PLACE}
      >
        <StatusIcon status="warn" className="h-4 w-4" />
        {t("held.title")}
      </h2>
      <p className="text-xs text-[var(--text-secondary)]">
        {t("held.explanation")}
      </p>
      <ul className="space-y-2">
        {held.map((change) => (
          <li
            key={heldKey(change)}
            className="flex flex-wrap items-center gap-2"
          >
            <span className="min-w-0 flex-1 basis-56 [overflow-wrap:anywhere]">
              {inWords(change)}
            </span>
            <Button
              variant="secondary"
              aria-label={t("held.dropNamed", { name: nameOf(change) })}
              onClick={() => setAsked(change)}
            >
              {t("held.drop")}
            </Button>
          </li>
        ))}
      </ul>
      <ConfirmDialog
        open={asked !== null}
        title={t("held.confirmTitle", { name: asked ? nameOf(asked) : "" })}
        confirmLabel={t("held.confirm")}
        busy={false}
        onConfirm={() => {
          if (asked) onDrop(asked);
          setAsked(null);
        }}
        onClose={() => setAsked(null)}
      >
        <p>{t("held.confirmExplanation")}</p>
      </ConfirmDialog>
    </section>
  );
}
