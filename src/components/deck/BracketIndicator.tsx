"use client";
/**
 * The builder's bracket badge: the deck's estimated bracket with its official
 * name, marked beta while Wizards labels the Commander Brackets beta, the
 * target beside it, the button that opens the audit, the five term bars, the
 * Game Changer and combo badges, and the warnings (I-77 requirements 1.2,
 * 1.4, 1.6, 2.7 and 11.3).
 *
 * Deck building (ui). The number is the assessment's `estimate`, never the
 * heuristic reading alone, and is labelled "estimated", never "your bracket".
 * A bracket the owner sets by hand replaces it on the badge under its own
 * label, "set by you"; the audit keeps the estimate beside it. The term bars
 * always show the computed scores. The target warning compares the target
 * with the same estimate (`targetMismatch`).
 *
 * Not responsible for: computing the estimate (`explainBracket`, through
 * `useDeckBracketAssessment`) or saving the override (the builder's store).
 *
 * @module deck/BracketIndicator
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { AnimatePresence } from "framer-motion";
import { StatTip } from "@/components/help/StatTip";
import { motion } from "@/components/ui/motion";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import type { BracketLevel } from "@/lib/deck/types";
import type { BracketScore } from "@/lib/deck/analysis-types";
import { BRACKET_DEFINITIONS, BRACKET_LEVELS } from "@/lib/constants/brackets";
import { minimumBracket } from "@/lib/deck/bracket-floor";
import { Zap, X, Infinity } from "lucide-react";
import type { BracketAssessment } from "@/lib/deck/bracket-assessment";
import { estimateFloorOf, type ComboData } from "@/lib/deck/explain-bracket";
import { targetMismatch } from "@/lib/deck/target-mismatch";
import { BracketAuditButton } from "./BracketAuditButton";
import { BracketBadgeHeader } from "./BracketBadgeHeader";
import { bracketNamesLine } from "./bracket-names";
import { BRACKET_BG, BRACKET_TEXT } from "./bracket-badge-styles";
import { BracketTermBars } from "./BracketTermBars";
import { BracketWarnings } from "./BracketWarnings";
import { ComboLookupNote } from "./ComboLookupNote";

interface BracketIndicatorProps {
  /** The term bars, the combo and Game Changer badges and the warnings (`scoreBracket`). */
  readonly score: BracketScore | null;
  /**
   * The deck's assessment from `explainBracket`, the one source of the
   * estimate: the badge shows its `estimate` and opens its audit (I-77 slice
   * 2), floors only under 60 cards (2.6). Null, like `score`, for a format
   * without bracket scoring.
   */
  readonly assessment: BracketAssessment | null;
  /**
   * The deck's combo lookup, from `comboDataOf`: pending, failed or never run
   * adds a note that the estimate does not count combos (issue #1840, I-77 4.3).
   */
  readonly comboData?: ComboData;
  readonly targetBracket?: BracketLevel;
  readonly manualBracket?: BracketLevel | null;
  readonly onManualBracketChange?: (bracket: BracketLevel | null) => void;
  readonly className?: string;
}

export function BracketIndicator({
  score,
  assessment,
  comboData,
  targetBracket,
  manualBracket,
  onManualBracketChange,
  className,
}: BracketIndicatorProps) {
  const t = useTranslations("deck");
  const tDetails = useTranslations("builder.details");
  // Controls visibility of the inline bracket-picker when no override is active
  const [showPicker, setShowPicker] = useState(false);

  if (!score || !assessment) {
    return (
      <div className={cn("rounded-lg bg-[var(--surface)] p-4", className)}>
        <p className="text-xs text-[var(--text-secondary)]">
          {t("bracket.noData")}
        </p>
      </div>
    );
  }

  // When a manual override is active, use it as the displayed bracket
  const isOverridden = manualBracket != null;
  const displayBracket = isOverridden ? manualBracket : assessment.estimate;

  const bracketColor = BRACKET_DEFINITIONS[displayBracket].color;
  const bgClass = BRACKET_BG[displayBracket];
  const bracketName = (level: BracketLevel) => t(`bracket.name.${level}`);
  const gameChangerFloor = estimateFloorOf(assessment.floors, [
    "gameChangers",
    "permanentFastMana",
  ]);
  const comboFloor = minimumBracket({
    gameChangers: 0,
    twoCardCombos: score.twoCardInfiniteCombos,
  });

  const handleSelectManual = (b: BracketLevel) => {
    onManualBracketChange?.(b);
    setShowPicker(false);
  };

  const handleReset = () => {
    onManualBracketChange?.(null);
    setShowPicker(false);
  };

  return (
    <div
      className={cn(
        "rounded-lg bg-[var(--surface)] border p-4 space-y-4",
        bgClass,
        className
      )}
    >
      {/* Header: the bracket shown, labelled for what it is (I-77 1.2), and the target */}
      <BracketBadgeHeader
        displayBracket={displayBracket}
        isOverridden={isOverridden}
        targetBracket={targetBracket}
      />

      <BracketAuditButton
        assessment={assessment}
        manualBracket={manualBracket}
      />

      {/* Manual override badge — shown when override is active */}
      {isOverridden && (
        <div className="flex items-center gap-2 rounded-md bg-[var(--tone-warning-fill)] border border-[var(--tone-warning-border)] px-2.5 py-1.5">
          <StatusIcon status="warn" />
          <div className="flex-1 min-w-0">
            <p className="text-xs font-medium text-[var(--tone-warning)]">
              {t("bracket.manualOverride", { bracket: manualBracket })}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              {t("bracket.ignoresGameChangers")}
            </p>
          </div>
          {onManualBracketChange && (
            <button
              type="button"
              onClick={handleReset}
              className="text-[var(--tone-warning)] hover:text-[var(--text-primary)] transition-colors shrink-0"
              aria-label={t("bracket.resetToCalculated")}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}

      {/* When no override, say the number is estimated + optional picker toggle */}
      {!isOverridden && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-[var(--text-secondary)] italic">
            {t("bracket.estimatedFromList")}
          </p>
          {onManualBracketChange && (
            <button
              type="button"
              onClick={() => setShowPicker((v) => !v)}
              className="text-xs text-[var(--text-secondary)] hover:text-[var(--accent-text)] underline underline-offset-2 transition-colors"
            >
              {showPicker ? t("bracket.cancel") : t("bracket.override")}
            </button>
          )}
        </div>
      )}

      {/* Inline bracket picker — visible when showPicker or editing an existing override */}
      <AnimatePresence>
        {(showPicker || isOverridden) && onManualBracketChange && (
          <motion.div
            key="bracket-picker"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <p className="text-xs text-[var(--text-secondary)] mb-2">
              {t("bracket.setManual")}
            </p>
            <div className="flex gap-1.5">
              {BRACKET_LEVELS.map((b) => (
                <button
                  type="button"
                  key={b}
                  onClick={() => handleSelectManual(b)}
                  className={cn(
                    "flex-1 h-8 rounded text-sm font-bold transition-all border",
                    manualBracket === b
                      ? cn(BRACKET_TEXT[b], "border-current bg-current/10")
                      : "border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)] hover:text-[var(--text-primary)]"
                  )}
                  aria-label={tDetails("targetBracketOption", {
                    level: b,
                    name: bracketName(b),
                  })}
                >
                  {b}
                </button>
              ))}
            </div>
            <p className="mt-1.5 text-xs text-[var(--text-secondary)]">
              {bracketNamesLine(bracketName)}
            </p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overall progress bar */}
      <div className="flex gap-1">
        {BRACKET_LEVELS.map((b) => (
          <div
            key={b}
            className="h-2 flex-1 origin-left rounded-full motion-safe:animate-chart-fill"
            style={{
              backgroundColor:
                b <= displayBracket
                  ? BRACKET_DEFINITIONS[b].color
                  : "var(--border)",
              animationDelay: `${(b - 1) * 80}ms`,
            }}
          />
        ))}
      </div>

      {/* The five term bars, always the computed scores, never the manual override */}
      <BracketTermBars
        dimensions={score.dimensions}
        bracketColor={bracketColor}
      />

      <ComboLookupNote comboData={comboData} />

      {/* 2-card infinite combo badge — none in Brackets 1–3 */}
      {score.twoCardInfiniteCombos > 0 && (
        <div className="flex items-center gap-1.5">
          <Infinity className="w-3.5 h-3.5 text-[var(--tone-danger)]" />
          <span className="text-xs text-[var(--tone-danger)] font-medium">
            {t("bracket.infiniteCombos", {
              count: score.twoCardInfiniteCombos,
              bracket: comboFloor,
            })}
          </span>
          <StatTip
            stat="two-card-combos"
            term={t("ruleWhy.about.twoCardCombos")}
          />
        </div>
      )}

      {/* Game Changers badge */}
      {score.gameChangers > 0 && (
        <div className="flex items-center gap-1.5">
          <Zap className="w-3.5 h-3.5 text-[var(--tone-warning)]" />
          <span className="text-xs text-[var(--tone-warning)] font-medium">
            {t("bracket.gameChangers", { count: score.gameChangers })}
            {t("bracket.gcForces", { bracket: gameChangerFloor })}
          </span>
          <StatTip
            stat="game-changers"
            term={t("ruleWhy.about.gameChangers")}
          />
        </div>
      )}

      <BracketWarnings
        warnings={score.warnings}
        mismatch={targetMismatch(assessment.estimate, targetBracket)}
      />
    </div>
  );
}
