"use client";
/**
 * What changed in the main build since the player last reviewed this build, and the press that says
 * it is reviewed now (I-55 4.6).
 *
 * Deck building (ui), loaded with `BuildScreen`. The main build of that review is a saved version
 * of the deck, read only here. Only a press moves it: opening a build, or settling its changes,
 * reviews nothing by itself.
 *
 * @module builder/builds/MainSinceReview
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import type { BuildAddress, OpenBuild } from "@/lib/deck/builds/build-editor";
import type { EditableBuild } from "@/lib/deck/builds/build-edit";
import {
  differenceBetween,
  differenceCount,
  type ListDifference,
} from "@/lib/deck/builds/build-difference";
import { pageBuilds } from "./builds-on-page";
import { DifferenceGroups } from "./DifferenceGroups";
import { useComparedList, type ComparedList } from "./use-compared-list";
import { FOCUS_PLACE } from "./use-focus-in-place";
import { useReviewFailureText } from "./use-review-failure-text";

/** Props of {@link MainSinceReview}. */
export interface MainSinceReviewProps {
  readonly address: BuildAddress;
  readonly build: OpenBuild;
  readonly cards: EditableBuild;
  /** Whether a change still waits for a choice: the build is not reviewed before that. */
  readonly hasHeld: boolean;
}

/** The section. */
export function MainSinceReview({
  address,
  build,
  cards,
  hasHeld,
}: MainSinceReviewProps) {
  const t = useTranslations("builder.builds.since");
  const { reviewedSnapshotId: id } = build;
  const reviewed = useComparedList(
    { address, cards },
    id === null ? { kind: "main" } : { kind: "version", id }
  );
  const difference = useMemo(
    () =>
      id !== null && reviewed.kind === "ready"
        ? differenceBetween(reviewed.cards, cards.main)
        : null,
    [id, reviewed, cards.main]
  );
  const count = difference ? differenceCount(difference) : 0;
  // Before a first review, or once its version was deleted, there is nothing to compare with.
  const canMark = id === null || reviewed.kind === "gone" || count > 0;
  const answer = (): string | null => {
    if (id === null) return t("never");
    switch (reviewed.kind) {
      case "ready":
        return t("count", { count });
      case "gone":
      case "loading":
        return t(reviewed.kind);
      case "failed":
        return null;
      default: {
        const unknown: never = reviewed;
        return unknown;
      }
    }
  };

  return (
    <section className="space-y-2">
      <h2 tabIndex={-1} className="font-semibold" {...FOCUS_PLACE}>
        {t("title")}
      </h2>
      <output className="block text-xs text-[var(--text-secondary)]">
        {answer()}
      </output>
      <ReadFailure of={reviewed} />
      {difference && count > 0 && <SinceDetails difference={difference} />}
      {canMark && <MarkReviewed address={address} hasHeld={hasHeld} />}
    </section>
  );
}

const NOTHING_HELD = [] as const;

function SinceDetails({ difference }: { readonly difference: ListDifference }) {
  const t = useTranslations("builder.builds.since");
  return (
    <details>
      <summary className={cn("cursor-pointer py-1", TOUCH_MIN_HEIGHT)}>
        {t("show")}
      </summary>
      <DifferenceGroups difference={difference} held={NOTHING_HELD} />
    </details>
  );
}

function ReadFailure({ of }: { readonly of: ComparedList }) {
  const t = useTranslations("builder.builds");
  if (of.kind !== "failed") return null;
  return (
    <div className="space-y-2">
      <ErrorLine className="text-sm">
        {of.reason === "other"
          ? t("since.loadFailed")
          : t(`dialog.${of.reason}`)}
      </ErrorLine>
      <Button variant="secondary" onClick={of.retry}>
        {t("dialog.retry")}
      </Button>
    </div>
  );
}

function MarkReviewed({
  address,
  hasHeld,
}: Pick<MainSinceReviewProps, "address" | "hasHeld">) {
  const t = useTranslations("builder.builds.since");
  const failureText = useReviewFailureText();
  const marking = useConfirmedAction(
    () => pageBuilds.markReviewed(address),
    // The section then says that nothing changed since.
    () => undefined
  );
  if (hasHeld) {
    return (
      <p className="text-xs text-[var(--text-secondary)]">{t("heldFirst")}</p>
    );
  }
  return (
    <div className="space-y-2">
      <Button
        variant="secondary"
        aria-disabled={marking.busy}
        onClick={() => {
          if (!marking.busy) void marking.confirm();
        }}
      >
        {t("mark")}
      </Button>
      {marking.failure && (
        <ErrorLine className="text-sm">
          {failureText(marking.failure)}
        </ErrorLine>
      )}
    </div>
  );
}
