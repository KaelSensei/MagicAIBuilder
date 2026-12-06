"use client";
/**
 * The bracket badge's five term bars: each heuristic term's score from 1 to 4
 * (ramp, draw, removal, win speed, average mana value), always the computed
 * scores, never the owner's manual bracket.
 *
 * Deck building (ui), inside `BracketIndicator`. Renders `scoreBracket`'s
 * dimensions; it computes nothing.
 *
 * @module deck/BracketTermBars
 */
import { useTranslations } from "next-intl";
import { motion } from "framer-motion";
import type { BracketScore } from "@/lib/deck/analysis-types";

// The five dimensions of the bracket engine. Kept separate from `stats.*` even
// where the English word coincides: "Draw" here is a 1–4 score, while
// `stats.cardDraw` is a card count. Same word, different quantity.
const DIMENSION_KEYS = [
  "ramp",
  "draw",
  "removal",
  "winSpeed",
  "avgCmc",
] as const;

/** Dimension scores run from 1 to 4: no list signal tells Bracket 5 from 4. */
const DIMENSION_STEPS = [1, 2, 3, 4] as const;

function MiniBar({
  label,
  value,
  bracketColor,
}: {
  readonly label: string;
  readonly value: number;
  readonly bracketColor: string;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-xs text-[var(--text-secondary)] w-20 shrink-0">
        {label}
      </span>
      <div className="flex-1 flex gap-0.5">
        {DIMENSION_STEPS.map((b) => (
          <motion.div
            key={b}
            className="h-2 flex-1 rounded-full"
            style={{
              backgroundColor: b <= value ? bracketColor : "var(--border)",
            }}
            initial={{ scaleX: 0, originX: 0 }}
            animate={{ scaleX: 1 }}
            transition={{ delay: b * 0.05, duration: 0.2 }}
          />
        ))}
      </div>
      <span className="text-xs text-[var(--text-secondary)] w-4 text-right">
        {value}
      </span>
    </div>
  );
}

/**
 * The term bars under their heading.
 *
 * @param props.dimensions - each term's score, 1 to 4
 * @param props.bracketColor - the colour of the bracket the badge shows
 */
export function BracketTermBars({
  dimensions,
  bracketColor,
}: {
  readonly dimensions: BracketScore["dimensions"];
  readonly bracketColor: string;
}) {
  const t = useTranslations("deck");
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs text-[var(--text-secondary)] uppercase tracking-wide">
          {t("bracket.dimensions")}
        </p>
        <p className="text-xs text-[var(--text-secondary)] italic">
          {t("bracket.dimensionsHint")}
        </p>
      </div>
      {DIMENSION_KEYS.map((key) => (
        <MiniBar
          key={key}
          label={t(`bracket.dimension.${key}`)}
          value={dimensions[key]}
          bracketColor={bracketColor}
        />
      ))}
    </div>
  );
}
