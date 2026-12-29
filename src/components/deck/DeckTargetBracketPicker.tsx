"use client";
/**
 * Picks the bracket a Commander deck aims for, among the five official
 * Commander Brackets.
 *
 * Context: deck building (ui), inside `DeckDetailsPanel`. The target is the
 * player's intent; the bracket estimate (`scoreBracket`) is the product's
 * reading of the list. The builder measures the deck against the target:
 * `GameChangersBadge` flags more Game Changers than the target allows, and
 * `DeckStats` compares ramp, draw and removal with the target's benchmarks.
 * Levels and colours come from `BRACKET_DEFINITIONS` (Wizards' bracket text of
 * 2026-12-14); names are localized under `deck.bracket.name.<level>`.
 *
 * Not responsible for: saving. The caller passes the store action.
 *
 * @module deck/DeckTargetBracketPicker
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { HelpTip } from "@/components/help/HelpTip";
import { cn } from "@/components/ui/utils";
import {
  BRACKET_DEFINITIONS,
  BRACKET_LEVELS,
  type BracketLevel,
} from "@/lib/constants/brackets";
import { bracketNamesLine } from "./bracket-names";

interface DeckTargetBracketPickerProps {
  /** The deck's saved target. */
  readonly value: BracketLevel;
  /** Called with the bracket the player picks. */
  readonly onChange: (bracket: BracketLevel) => void;
}

/**
 * One toggle button per official bracket, with the target pressed.
 *
 * Each button shows its number and is named "Bracket <n>: <name>", so the
 * visible number stays part of the accessible name (WCAG 2.5.3, label in name).
 */
export function DeckTargetBracketPicker({
  value,
  onChange,
}: DeckTargetBracketPickerProps) {
  const t = useTranslations("builder.details");
  const tDeck = useTranslations("deck");
  const tTip = useTranslations("common.helpTip");
  const labelId = useId();
  const bracketName = (level: BracketLevel) => tDeck(`bracket.name.${level}`);

  return (
    <div className="space-y-1.5 border-b border-[var(--line)] px-3 py-2">
      <div className="flex items-baseline justify-between gap-2">
        <div className="flex items-center gap-0.5 text-xs text-[var(--text-secondary)]">
          <span id={labelId}>{t("targetBracket")}</span>
          <HelpTip
            label={tTip("about", { term: t("targetBracket") })}
            explains={{ text: bracketNamesLine(bracketName) }}
          />
        </div>
        <span
          className="text-xs font-medium"
          style={{ color: BRACKET_DEFINITIONS[value].color }}
        >
          {bracketName(value)}
        </span>
      </div>
      {/* A native fieldset carries the group role (Sonar S6819); the label stays
          in the row above, beside the current bracket, so it names the group by
          id rather than as a <legend>. */}
      <fieldset
        aria-labelledby={labelId}
        className="m-0 flex min-w-0 gap-1.5 border-0 p-0"
      >
        {BRACKET_LEVELS.map((level) => {
          const pressed = level === value;
          return (
            <button
              key={level}
              type="button"
              aria-pressed={pressed}
              aria-label={t("targetBracketOption", {
                level,
                name: bracketName(level),
              })}
              onClick={() => onChange(level)}
              style={
                pressed
                  ? { color: BRACKET_DEFINITIONS[level].color }
                  : undefined
              }
              className={cn(
                "h-7 flex-1 rounded border text-xs font-medium tabular-nums transition-colors",
                pressed
                  ? "border-current bg-current/10"
                  : "border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)] hover:text-[var(--text-primary)]"
              )}
            >
              {level}
            </button>
          );
        })}
      </fieldset>
    </div>
  );
}
