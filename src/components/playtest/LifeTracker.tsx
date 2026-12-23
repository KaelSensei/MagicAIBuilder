"use client";
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Heart } from "lucide-react";
import { cn } from "@/components/ui/utils";
import { hasLostOnLife } from "@/lib/playtest/engine";
import type { LifeHistoryEntry, Phase } from "@/lib/playtest/engine";

interface LifeTrackerProps {
  readonly lifeTotal: number;
  readonly lifeHistory: readonly LifeHistoryEntry[];
  readonly onDamage: (amount: number) => void;
  readonly onHeal: (amount: number) => void;
  readonly onUndo?: () => void;
}

const QUICK_BUTTONS = [
  { label: "+1", action: "heal", amount: 1 },
  { label: "+5", action: "heal", amount: 5 },
  { label: "-1", action: "damage", amount: 1 },
  { label: "-5", action: "damage", amount: 5 },
] as const;

export function LifeTracker({
  lifeTotal,
  lifeHistory,
  onDamage,
  onHeal,
  onUndo,
}: LifeTrackerProps) {
  const t = useTranslations("playtest");
  // Phase names come from the catalog, shared with PhaseTracker, which used to
  // keep its own identical copy.
  const formatPhase = (phase: Phase) => t(`phases.${phase}`);
  const [customInput, setCustomInput] = useState("");
  // The engine's own rule (CR 704.5a), so the tracker and the engine cannot disagree.
  const hasLost = hasLostOnLife({ lifeTotal });

  function handleCustomSubmit() {
    const val = Number.parseInt(customInput, 10);
    if (!Number.isNaN(val) && val !== 0) {
      if (val > 0) onHeal(val);
      else onDamage(Math.abs(val));
      setCustomInput("");
    }
  }

  return (
    <div className="bg-[var(--surface)] rounded-xl p-4 space-y-4">
      {/* Life total */}
      <div className="text-center">
        <div
          className={cn(
            "font-black tabular-nums leading-none",
            hasLost
              ? "text-red-400 text-6xl"
              : "text-[var(--text-primary)] text-7xl"
          )}
        >
          {lifeTotal}
        </div>
        {hasLost && (
          <p className="text-red-400 font-medium mt-1 text-sm">
            {t("gameOver")}
          </p>
        )}
        <div className="flex items-center justify-center gap-1 mt-1 text-[var(--text-secondary)] text-xs">
          <Heart size={12} />
          <span>{t("life.total")}</span>
        </div>
      </div>

      {/* Quick buttons */}
      <div className="grid grid-cols-4 gap-2">
        {QUICK_BUTTONS.map(({ label, action, amount }) => (
          <button
            type="button"
            key={label}
            aria-label={label}
            onClick={() =>
              action === "heal" ? onHeal(amount) : onDamage(amount)
            }
            className={cn(
              "py-2 rounded-lg font-bold text-sm transition-colors",
              action === "heal"
                ? "bg-green-600/20 text-green-300 hover:bg-green-600/40"
                : "bg-red-600/20 text-red-300 hover:bg-red-600/40"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Custom input */}
      <div className="flex gap-2">
        <input
          type="number"
          value={customInput}
          onChange={(e) => setCustomInput(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && handleCustomSubmit()}
          // No caption sits beside this field, and a placeholder is no name
          // (WCAG 2.2 SC 1.3.1 and 4.1.2).
          aria-label={t("life.customLabel")}
          placeholder={t("life.customPlaceholder")}
          className="min-w-0 flex-1 bg-[var(--surface-hover)] border border-[var(--border)] rounded-lg px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-secondary)]"
        />
        <button
          type="button"
          onClick={handleCustomSubmit}
          className="px-3 py-2 bg-[var(--surface-hover)] hover:bg-[var(--surface-hover)] rounded-lg text-sm text-[var(--text-primary)] transition-colors"
        >
          {t("life.apply")}
        </button>
      </div>

      {/* Undo: below `lg` the strip under the board has it (`UndoBar`) */}
      {onUndo && (
        <button
          type="button"
          onClick={onUndo}
          className="max-lg:hidden w-full py-1.5 rounded-lg text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--surface-hover)] transition-colors"
        >
          ↩ {t("life.undo")}
        </button>
      )}

      {/* Life history */}
      {lifeHistory.length > 0 && (
        <div className="space-y-1 max-h-36 overflow-y-auto">
          <p className="text-xs font-semibold text-[var(--text-secondary)] uppercase">
            {t("life.history")}
          </p>
          {[...lifeHistory].reverse().map((entry) => (
            <div
              key={`${entry.timestamp}-${entry.turn}-${entry.phase}-${entry.delta}`}
              className="flex items-center justify-between text-xs py-1 px-2 rounded bg-[var(--surface-hover)]"
            >
              <span className="text-[var(--text-secondary)]">
                T{entry.turn} {formatPhase(entry.phase)}
              </span>
              <span
                className={cn(
                  "font-bold",
                  entry.delta > 0 ? "text-green-400" : "text-red-400"
                )}
              >
                {entry.delta > 0 ? "+" : ""}
                {entry.delta}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
