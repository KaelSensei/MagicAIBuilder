"use client";

import { Dices } from "lucide-react";
import { useTranslations } from "next-intl";
import type { DiceRoll } from "@/lib/playtest/engine";

interface DiceRollerProps {
  readonly rolls: readonly DiceRoll[];
  readonly onRoll: (sides: number) => void;
}

export function DiceRoller({ rolls, onRoll }: DiceRollerProps) {
  const t = useTranslations("playtest.dice");
  const latest = rolls.at(-1);

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3">
      <Dices className="h-4 w-4 text-[var(--accent-text)]" aria-hidden="true" />
      <span className="mr-1 text-xs font-medium text-[var(--text-secondary)]">{t("title")}</span>
      {[6, 20].map((sides) => (
        <button
          key={sides}
          type="button"
          onClick={() => onRoll(sides)}
          className="rounded-md border border-[var(--line)] bg-[var(--surface-hover)] px-2.5 py-1 text-xs text-[var(--text-primary)] transition-colors hover:border-[var(--accent)] hover:bg-[var(--surface-hover)]"
        >
          {t("roll", { sides })}
        </button>
      ))}
      {latest && (
        <output
          aria-label={t("latest")}
          className="ml-auto flex items-baseline gap-1 rounded-lg bg-[var(--accent-soft)] px-3 py-1 text-[var(--accent-text)]"
        >
          <span className="text-[0.6875rem] text-[var(--accent-text)]">d{latest.sides}</span>
          <strong className="text-lg leading-none">{latest.result}</strong>
        </output>
      )}
    </div>
  );
}
