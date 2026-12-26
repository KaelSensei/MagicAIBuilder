"use client";
import { useTranslations } from "next-intl";
import { ChevronLeft, ChevronRight, SkipForward } from "lucide-react";
import { TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { isFirstPhase, PHASES, type Phase } from "@/lib/playtest/engine";

interface PhaseTrackerProps {
  readonly turn: number;
  readonly phase: Phase;
  /** Corrects a mistaken "next phase": the marker goes back one step, inside the turn. */
  readonly onPreviousPhase: () => void;
  readonly onNextPhase: () => void;
  readonly onNextTurn: () => void;
}

export function PhaseTracker({
  turn,
  phase,
  onPreviousPhase,
  onNextPhase,
  onNextTurn,
}: PhaseTrackerProps) {
  const t = useTranslations("playtest");
  // Phase names live in the catalog rather than a local map, so PhaseTracker
  // and LifeTracker cannot drift apart — they each had their own copy.
  const phaseLabel = (p: Phase) => t(`phases.${p}`);

  return (
    <div className="bg-[var(--surface)] rounded-xl p-4 space-y-3">
      {/* Turn badge */}
      <div className="flex items-center justify-between">
        <h3 className="text-[var(--text-primary)] font-bold text-lg">{t("turn", { turn })}</h3>
        <span className="text-xs text-[var(--text-secondary)] bg-[var(--surface-hover)] px-2 py-1 rounded">
          {phaseLabel(phase)}
        </span>
      </div>

      {/* Phases list */}
      <div className="flex flex-wrap gap-1.5">
        {PHASES.map((p) => (
          <span
            key={p}
            data-testid={`phase-${p}`}
            data-active={p === phase ? "true" : "false"}
            className={cn(
              "px-2 py-1 rounded text-xs font-medium transition-colors",
              p === phase
                ? "bg-[var(--accent)] text-[var(--on-accent)]"
                : "bg-[var(--surface-hover)] text-[var(--text-secondary)]"
            )}
          >
            {phaseLabel(p)}
          </span>
        ))}
      </div>

      {/* Action buttons: "Next turn" takes a line of its own where the words do not fit. */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onPreviousPhase}
          disabled={isFirstPhase({ phase })}
          aria-label={t("phaseTracker.previousPhase")}
          className={cn(
            TOUCH_MIN_WIDTH,
            "flex shrink-0 items-center justify-center px-2.5 py-2 bg-[var(--accent-soft)] hover:bg-[var(--surface-hover)] text-[var(--accent-text)] rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          )}
        >
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={onNextPhase}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-[var(--accent-soft)] hover:bg-[var(--surface-hover)] text-[var(--accent-text)] rounded-lg text-sm font-medium transition-colors"
        >
          <ChevronRight size={16} />
          {t("phaseTracker.nextPhase")}
        </button>
        <button
          type="button"
          onClick={onNextTurn}
          className="flex-1 flex items-center justify-center gap-1.5 py-2 bg-[var(--accent-soft)] hover:bg-[var(--surface-hover)] text-[var(--accent-text)] rounded-lg text-sm font-medium transition-colors"
        >
          <SkipForward size={16} />
          {t("phaseTracker.nextTurn")}
        </button>
      </div>
    </div>
  );
}
