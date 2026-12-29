"use client";
/**
 * What the History panel shows once it is open: the deck's snapshots with what
 * the player can do to each, or why there is none.
 *
 * Deck building (ui), loaded on demand by `SnapshotsPanel`, so that the
 * builder's first load holds the panel's header only (`perf-budgets.json`,
 * I-71 slice 7). The panel owns the requests; this owns which row asks for a
 * confirmation.
 *
 * @module deck/SnapshotList
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Camera, Loader2 } from "lucide-react";
import { EmptyState } from "@/components/help/EmptyState";
import { Button } from "@/components/ui/Button";
import type { SnapshotMeta } from "@/lib/db/snapshot-api";
import {
  SnapshotRow,
  type SnapshotCommands,
  type SnapshotQuestion,
} from "./SnapshotRow";

/** What the open list shows. A failed load is not an empty history. */
export type SnapshotListView = "loading" | "failed" | "empty" | "list";

/** What the panel hands to its list. */
export interface SnapshotListProps extends SnapshotCommands {
  readonly view: SnapshotListView;
  /** Newest first. */
  readonly snapshots: readonly SnapshotMeta[];
  /** Why the list could not be read, in the player's language. */
  readonly loadError: string | null;
  /** The deck's cards as the title bar counts them, which each snapshot is compared with. */
  readonly currentCardCount: number;
  readonly onRetry: () => void;
  /** Opens the panel's field that names a new snapshot. */
  readonly onSave: () => void;
}

/** What the icons of a row do, in words, then a row per snapshot. */
function SnapshotRows({
  snapshots,
  currentCardCount,
  ...commands
}: Pick<SnapshotListProps, "snapshots" | "currentCardCount"> &
  SnapshotCommands) {
  const t = useTranslations("deck.snapshots");
  // One question at a time: asking about a row takes back the one before.
  const [asked, setAsked] = useState<{
    readonly snapshotId: string;
    readonly question: SnapshotQuestion;
  } | null>(null);
  return (
    <>
      <p className="px-3 pt-2 text-xs text-[var(--text-secondary)]">
        {t("actionsHelp")}
      </p>
      <ul className="divide-y divide-[var(--line)]">
        {snapshots.map((snapshot) => (
          <SnapshotRow
            key={snapshot.id}
            snapshot={snapshot}
            currentCardCount={currentCardCount}
            asked={asked?.snapshotId === snapshot.id ? asked.question : null}
            onAsk={(question) =>
              setAsked(question && { snapshotId: snapshot.id, question })
            }
            {...commands}
          />
        ))}
      </ul>
    </>
  );
}

/** The open list, in one of its four states. */
export function SnapshotList({
  view,
  snapshots,
  loadError,
  currentCardCount,
  onRetry,
  onSave,
  onDelete,
  onRestore,
  onPlay,
}: SnapshotListProps) {
  const t = useTranslations("deck.snapshots");
  switch (view) {
    case "loading":
      return (
        <div className="flex items-center justify-center py-6">
          <Loader2 className="w-4 h-4 animate-spin text-[var(--text-secondary)]" />
        </div>
      );
    case "failed":
      return (
        <div
          role="alert"
          className="flex flex-col items-center gap-2 py-6 text-xs text-[var(--tone-danger)]"
        >
          <p>{loadError}</p>
          <button
            type="button"
            onClick={onRetry}
            className="px-2 py-1 rounded border border-[var(--line)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] transition-colors"
          >
            {t("retry")}
          </button>
        </div>
      );
    case "empty":
      return (
        <EmptyState
          className="p-3"
          action={
            <Button variant="secondary" onClick={onSave}>
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              {t("saveSnapshot")}
            </Button>
          }
          help="glossary#snapshot"
        >
          {t("noSnapshots")}
        </EmptyState>
      );
    case "list":
      return (
        <SnapshotRows
          snapshots={snapshots}
          currentCardCount={currentCardCount}
          onDelete={onDelete}
          onRestore={onRestore}
          onPlay={onPlay}
        />
      );
    default: {
      const exhaustive: never = view;
      return exhaustive;
    }
  }
}
