"use client";
/**
 * The changes the main build overtook, and their review (I-55 4.2, 4.4): what the build asked for,
 * what the main build has now, and which of the two stays.
 *
 * Deck building (ui), loaded with `BuildScreen`. It comes before the cards: no other edit of the
 * build is taken until every change here is settled.
 *
 * @module builder/builds/HeldChanges
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { StatusIcon } from "@/components/ui/StatusIcon";
import type { BuildAddress, OpenBuild } from "@/lib/deck/builds/build-editor";
import type { HeldChange } from "@/lib/deck/builds/build-view";
import { HeldChangeItem } from "./HeldChangeItem";
import { useBuildReview } from "./use-build-review";
import { FOCUS_PLACE } from "./use-focus-in-place";
import { heldKey, useHeldText } from "./use-held-text";

/** Props of {@link HeldChanges}. */
export interface HeldChangesProps {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
  readonly held: readonly HeldChange[];
}

/** Nothing while every change stands. Dropping one cannot be undone, so it is asked first. */
export function HeldChanges({ address, build, held }: HeldChangesProps) {
  const t = useTranslations("builder.builds.held");
  const { nameOf } = useHeldText();
  const { isBusy, failure, choose } = useBuildReview(address, build);
  const [asked, setAsked] = useState<HeldChange | null>(null);

  if (held.length === 0) return null;
  return (
    <section className="space-y-3 rounded-[var(--radius-control)] border border-[var(--tone-warning-border)] p-3">
      <h2
        tabIndex={-1}
        className="flex items-center gap-2 font-semibold"
        {...FOCUS_PLACE}
      >
        <StatusIcon status="warn" className="h-4 w-4" />
        {t("title", { count: held.length })}
      </h2>
      <p className="text-xs text-[var(--text-secondary)]">{t("explanation")}</p>
      <ul className="space-y-3">
        {held.map((change) => (
          <HeldChangeItem
            key={heldKey(change)}
            held={change}
            isBusy={isBusy}
            failure={failure?.key === heldKey(change) ? failure.text : null}
            onChoose={(choice) => void choose(change, choice)}
            onAskTakeMain={() => {
              if (!isBusy) setAsked(change);
            }}
          />
        ))}
      </ul>
      <ConfirmDialog
        open={asked !== null}
        title={t("confirmTitle", { name: asked ? nameOf(asked) : "" })}
        confirmLabel={t("confirm")}
        busy={false}
        onConfirm={() => {
          if (asked) void choose(asked, { kind: "takeMain" });
          setAsked(null);
        }}
        onClose={() => setAsked(null)}
      >
        <p>{t("confirmExplanation")}</p>
      </ConfirmDialog>
    </section>
  );
}
