"use client";
/**
 * How many players a playtest game has: the choice before the deal, and its reminder in the header
 * while the game runs (I-42 requirement 4.3).
 *
 * Playtest (ui). The formats usually played multiplayer ask; Duel Commander and the constructed
 * formats always have two players, so both parts render nothing for them. Not responsible for what
 * the count changes (`sessionRules` in `lib/playtest/deal.ts`).
 *
 * @module components/playtest/TableSize
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import type { DeckFormat } from "@/lib/deck/formats";
import { sessionRules } from "@/lib/playtest/deal";
import type { PlaytestEngine } from "@/lib/playtest/engine";
import { offersMultiplayerChoice } from "@/lib/playtest/free-mulligan";

interface TableSizeChoiceProps {
  readonly format: DeckFormat;
  /** Whether the next game has more than two players. */
  readonly multiplayer: boolean;
  readonly onChange: (multiplayer: boolean) => void;
}

/** The multiplayer box, with the life, the mulligan and the turn-1 draw the answer gives. */
export function TableSizeChoice({
  format,
  multiplayer,
  onChange,
}: TableSizeChoiceProps) {
  const t = useTranslations("playtest.start");
  const effectId = useId();
  if (!offersMultiplayerChoice(format)) return null;

  const { startingLife, firstMulliganFree } = sessionRules(format, multiplayer);
  return (
    <div className="flex max-w-md flex-col items-center gap-1 text-center text-[var(--text-secondary)]">
      <label className="flex min-h-6 items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={multiplayer}
          onChange={(event) => onChange(event.target.checked)}
          aria-describedby={effectId}
          className="h-4 w-4 accent-[var(--accent)]"
        />
        {t("multiplayer")}
      </label>
      <p id={effectId} className="text-xs">
        {t("tableRules", {
          life: startingLife,
          mulligan: firstMulliganFree ? "free" : "counted",
          table: multiplayer ? "multiplayer" : "twoPlayer",
        })}
      </p>
    </div>
  );
}

interface PlayedTableSizeProps {
  /** The format the game was dealt in, which can differ from the deck's once resumed. */
  readonly format: DeckFormat;
  readonly engine: Pick<PlaytestEngine, "multiplayer">;
}

/** The count the running game was started with, for the formats that ask. */
export function PlayedTableSize({ format, engine }: PlayedTableSizeProps) {
  const t = useTranslations("playtest");
  if (!offersMultiplayerChoice(format)) return null;
  return (
    <span className="text-xs whitespace-nowrap text-[var(--text-secondary)]">
      {t("tableSize", {
        table: engine.multiplayer ? "multiplayer" : "twoPlayer",
      })}
    </span>
  );
}
