"use client";
/**
 * The deck's Game Changers in the Stats panel: their count against what the target bracket allows,
 * their names, and what a Game Changer is behind a "Why?" (I-27 slice 5).
 *
 * Deck building (ui). The builder shows it only in a format with brackets, which is Commander.
 *
 * @module deck/GameChangersBadge
 */
import { useTranslations } from "next-intl";
import { Zap } from "lucide-react";
import { cn } from "@/components/ui/utils";
import {
  BRACKET_DEFINITIONS,
  type BracketLevel,
} from "@/lib/constants/brackets";
import { minimumBracket, permanentFastManaIn } from "@/lib/deck/bracket-floor";
import { DeckFigure, PRESSABLE_WORDS_CLASS } from "./ShowInDeck";
import { WarningWhy } from "./WarningWhy";

interface GameChangersBadgeProps {
  readonly count: number;
  readonly names?: string[];
  readonly targetBracket?: BracketLevel;
  readonly className?: string;
}

interface GameChangersCountProps {
  readonly count: number;
  readonly maxAllowed: number;
  readonly isOverLimit: boolean;
}

/** The count beside what the bracket allows; a press shows the cards in the deck. */
function GameChangersCount({
  count,
  maxAllowed,
  isOverLimit,
}: GameChangersCountProps) {
  const t = useTranslations("deck");
  return (
    <DeckFigure
      count={count}
      filter={{ gameChangersOnly: true }}
      className="inline-flex items-baseline gap-1.5"
    >
      <span
        className={cn(
          "text-sm font-medium",
          isOverLimit
            ? "text-[var(--tone-warning)]"
            : "text-[var(--text-primary)]"
        )}
      >
        {count}
      </span>{" "}
      <span
        className={cn(
          "text-xs text-[var(--text-secondary)]",
          PRESSABLE_WORDS_CLASS
        )}
      >
        {t("stats.gameChangersOutOf", {
          max: maxAllowed === Infinity ? "∞" : String(maxAllowed),
        })}
      </span>
    </DeckFigure>
  );
}

export function GameChangersBadge({
  count,
  names = [],
  targetBracket = 3,
  className,
}: GameChangersBadgeProps) {
  const t = useTranslations("deck");
  const maxAllowed = BRACKET_DEFINITIONS[targetBracket].maxGameChangers;
  const floor = minimumBracket({
    gameChangers: count,
    permanentFastMana: permanentFastManaIn(names).length,
    twoCardCombos: 0,
  });
  const isOverLimit = floor > targetBracket;

  return (
    <div
      className={cn(
        "rounded-lg border p-3 flex items-start gap-3",
        isOverLimit
          ? "bg-[var(--tone-warning-fill)] border-[var(--tone-warning-border)]"
          : "bg-[var(--surface)] border-[var(--line)]",
        className
      )}
    >
      <Zap
        className={cn(
          "w-4 h-4 mt-0.5 shrink-0",
          isOverLimit
            ? "text-[var(--tone-warning)]"
            : "text-[var(--text-secondary)]"
        )}
      />
      <div className="flex-1 min-w-0">
        <div className="flex flex-wrap items-baseline gap-x-1.5">
          <GameChangersCount
            count={count}
            maxAllowed={maxAllowed}
            isOverLimit={isOverLimit}
          />
          {isOverLimit && maxAllowed === 0 && (
            <span className="text-xs text-[var(--tone-warning)] font-medium">
              {t("stats.gcOverLimit", { bracket: targetBracket })}
            </span>
          )}
          {isOverLimit && maxAllowed > 0 && (
            <span className="text-xs text-[var(--tone-warning)] font-medium">
              {t("stats.gcForcesBracket", {
                bracket: floor,
              })}
            </span>
          )}
          {count > 0 && (
            <WarningWhy warning="gameChangers" format="commander" />
          )}
        </div>
        {names.length > 0 && (
          <ul className="mt-1 space-y-0.5">
            {names.slice(0, 5).map((name) => (
              <li
                key={name}
                className="text-xs text-[var(--text-secondary)] truncate"
              >
                • {name}
              </li>
            ))}
            {names.length > 5 && (
              <li className="text-xs text-[var(--text-secondary)]">
                {t("stats.andMore", { count: names.length - 5 })}
              </li>
            )}
          </ul>
        )}
      </div>
    </div>
  );
}
