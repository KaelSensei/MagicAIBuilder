"use client";
/**
 * One row of the History panel's list: what the snapshot holds, how far the
 * deck has moved since, and what the player can do with it.
 *
 * Deck building (ui).
 *
 * @module deck/SnapshotRow
 */
import { useState } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Dices, RotateCcw, Trash2 } from "lucide-react";
import { MIN_TARGET_SIZE, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { SnapshotMeta } from "@/lib/db/snapshot-api";

/** A row's icon button: 24 px for a mouse, 44 px for a finger (I-117 requirement 6.1). */
const ROW_ACTION = cn(
  MIN_TARGET_SIZE,
  TOUCH_MIN_WIDTH,
  "p-1 rounded hover:bg-[var(--surface)] text-[var(--text-secondary)] transition-colors [@media(pointer:coarse)]:min-h-11"
);

/** What a row asks the player to confirm. */
export type SnapshotQuestion = "restore" | "delete";

/** What the panel does with a snapshot; the first two settle once the request has, whatever its answer. */
export interface SnapshotCommands {
  readonly onDelete: (snapshotId: string) => Promise<void>;
  readonly onRestore: (snapshotId: string) => Promise<void>;
  readonly onPlay: (snapshotId: string) => void;
}

interface SnapshotRowProps extends SnapshotCommands {
  readonly snapshot: SnapshotMeta;
  /** The deck's cards as the title bar counts them. */
  readonly currentCardCount: number;
  readonly asked: SnapshotQuestion | null;
  /** Asks a question in the place of the row's actions; null takes it back. */
  readonly onAsk: (question: SnapshotQuestion | null) => void;
}

/** One snapshot: what it holds, how far the deck has moved since, and its actions. */
export function SnapshotRow({
  snapshot,
  currentCardCount,
  ...actions
}: SnapshotRowProps) {
  const t = useTranslations("deck.snapshots");
  const format = useFormatter();
  return (
    <li className="px-3 py-2 hover:bg-[var(--surface-hover)] transition-colors">
      <div className="flex items-start gap-2">
        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-[var(--text-primary)] truncate">
            {snapshot.name}
          </p>
          <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
            <span className="text-[0.6875rem] text-[var(--text-secondary)]">
              {format.dateTime(new Date(snapshot.createdAt), {
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
            <span
              aria-hidden="true"
              className="text-[0.6875rem] text-[var(--text-secondary)]"
            >
              ·
            </span>
            <span className="text-[0.6875rem] text-[var(--text-secondary)]">
              {t("cards", { count: snapshot.cardCount })}
            </span>
            {snapshot.commander && (
              <span className="text-[0.6875rem] text-[var(--text-primary)] truncate max-w-[100px]">
                {snapshot.commander}
              </span>
            )}
            <DiffBadge
              snapshotCount={snapshot.cardCount}
              currentCount={currentCardCount}
            />
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <SnapshotActions snapshot={snapshot} {...actions} />
        </div>
      </div>
    </li>
  );
}

const CONFIRM_CLASS =
  "text-[0.6875rem] px-1.5 py-0.5 rounded border transition-colors";

/** Playtest, restore and delete; the last two ask first, in the place of all three. */
function SnapshotActions({
  snapshot: { id: snapshotId },
  asked,
  onAsk,
  onDelete,
  onRestore,
  onPlay,
}: Omit<SnapshotRowProps, "currentCardCount">) {
  const t = useTranslations("deck.snapshots");
  const [isActing, setIsActing] = useState(false);

  // The question closes whatever the answer: the panel tells a failure.
  const confirm = async (action: (id: string) => Promise<void>) => {
    setIsActing(true);
    await action(snapshotId);
    setIsActing(false);
    onAsk(null);
  };

  if (asked !== null) {
    const isDeletion = asked === "delete";
    return (
      <>
        <button
          type="button"
          onClick={() => void confirm(isDeletion ? onDelete : onRestore)}
          disabled={isActing}
          className={cn(
            CONFIRM_CLASS,
            "disabled:opacity-50",
            isDeletion
              ? "bg-[var(--tone-danger-fill)] text-[var(--tone-danger)] border-[var(--tone-danger-border)] hover:border-[var(--tone-danger)]"
              : "bg-[var(--tone-warning-fill)] text-[var(--tone-warning)] border-[var(--tone-warning-border)] hover:border-[var(--tone-warning)]"
          )}
        >
          {t(isDeletion ? "deleteConfirm" : "confirm")}
        </button>
        <button
          type="button"
          onClick={() => onAsk(null)}
          className={cn(
            CONFIRM_CLASS,
            "border-[var(--line)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          )}
        >
          {t("no")}
        </button>
      </>
    );
  }
  return (
    <>
      <button
        type="button"
        onClick={() => onPlay(snapshotId)}
        aria-label={t("playtestTooltip")}
        className={cn(ROW_ACTION, "hover:text-[var(--text-primary)]")}
      >
        <Dices className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
      <button
        type="button"
        onClick={() => onAsk("restore")}
        aria-label={t("restoreTooltip")}
        className={cn(ROW_ACTION, "hover:text-[var(--tone-warning)]")}
      >
        <RotateCcw className="w-3.5 h-3.5" />
      </button>
      <button
        type="button"
        onClick={() => onAsk("delete")}
        aria-label={t("deleteTooltip")}
        className={cn(ROW_ACTION, "hover:text-[var(--tone-danger)]")}
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </>
  );
}

function DiffBadge({
  snapshotCount,
  currentCount,
}: {
  readonly snapshotCount: number;
  readonly currentCount: number;
}) {
  const t = useTranslations("deck.snapshots");
  const diff = currentCount - snapshotCount;
  if (diff === 0) return null;
  const signed = diff > 0 ? `+${diff}` : String(diff);
  return (
    <span
      className={cn(
        "text-[0.6875rem] px-1.5 py-0.5 rounded font-semibold",
        diff > 0
          ? "bg-[var(--tone-success-fill)] text-[var(--tone-success)] border border-[var(--tone-success-border)]"
          : "bg-[var(--tone-danger-fill)] text-[var(--tone-danger)] border border-[var(--tone-danger-border)]"
      )}
    >
      {t("cardsDiff", { count: Math.abs(diff), signed })}
    </span>
  );
}
