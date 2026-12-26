"use client";
/**
 * The commander-damage tally beside the life tracker: the player types the combat damage a
 * commander dealt, then records it against one imagined opponent, and sees each opponent's total
 * per commander and the loss at 21 (CR 903.10a, 704.6c).
 *
 * Context: playtest, the UI. The engine owns the rule and the view (`commanderDamageByOpponent`);
 * this component renders that view and dispatches one command per tap, which writes its line in the
 * action log. Undo leaves the tally, so a second button takes a wrong amount off. It renders
 * nothing when the game offers no tally: Brawl (CR 903.12h), Oathbreaker, the constructed formats,
 * or a deck without a commander.
 * Not responsible for: opponents' life totals or damage the player takes.
 */
import { useId, useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { LOSS_BUTTON_CLASS } from "@/components/playtest/change-tone";
import { cn } from "@/components/ui/utils";
import {
  commanderDamageByOpponent,
  isCommanderDamageAmount,
  isDamageCorrection,
  type CommanderDamageFromCommander,
  type OpponentCommanderDamage,
  type PlaytestCommand,
  type PlaytestEngine,
} from "@/lib/playtest/engine";

interface CommanderDamageTallyProps {
  /** The current game; the tally is read from it. */
  readonly engine: PlaytestEngine;
  /** The store's `dispatch`: each tap sends one hit, or the correction of one. */
  readonly onDispatch: (command: PlaytestCommand) => void;
}

/** The amount typed, when it is one the engine accepts (a whole number above zero), else null. */
function parseAmount(text: string): number | null {
  if (text.trim() === "") return null;
  const amount = Number(text);
  return isCommanderDamageAmount(amount) ? amount : null;
}

/**
 * Shows the commander-damage tally of a Commander playtest and records the player's taps.
 *
 * The buttons stay disabled for an amount the engine would refuse, by the same checks, so a
 * refused amount never looks recorded: a hit takes a whole number above zero, and a correction no
 * more than the total.
 *
 * @param props - the game and the store's dispatch
 * @returns the tally panel, or nothing when the game offers no tally
 */
export function CommanderDamageTally({
  engine,
  onDispatch,
}: CommanderDamageTallyProps) {
  const t = useTranslations("playtest.commanderDamage");
  const amountId = useId();
  const [amountText, setAmountText] = useState("");
  const seats = useMemo(() => commanderDamageByOpponent(engine), [engine]);
  if (seats.length === 0) return null;

  const amount = parseAmount(amountText);
  const changeTally: ChangeTally = (type, opponent, commanderId) => {
    if (amount === null) return;
    onDispatch({ type, opponent, commanderId, amount });
  };

  return (
    <section className="bg-[var(--surface)] rounded-xl p-4 space-y-3">
      <h3 className="text-[var(--text-primary)] font-semibold text-sm">
        {t("title")}
      </h3>
      <p className="text-xs text-[var(--text-secondary)]">{t("hint")}</p>
      <div className="flex items-center gap-2">
        <label
          htmlFor={amountId}
          className="text-xs text-[var(--text-secondary)]"
        >
          {t("amount")}
        </label>
        <input
          id={amountId}
          type="number"
          min={1}
          step={1}
          inputMode="numeric"
          value={amountText}
          onChange={(event) => setAmountText(event.target.value)}
          className="w-20 bg-[var(--surface-hover)] border border-[var(--border)] rounded-lg px-2 py-1 text-sm text-[var(--text-primary)]"
        />
      </div>
      {seats.map((seat) => (
        <OpponentTally
          key={seat.opponent}
          seat={seat}
          amount={amount}
          onChange={changeTally}
        />
      ))}
    </section>
  );
}

/** Records the typed amount from a commander to an opponent, or takes it off. */
type ChangeTally = (
  type: "commanderDamage" | "correctCommanderDamage",
  opponent: number,
  commanderId: string
) => void;

interface OpponentTallyProps {
  readonly seat: OpponentCommanderDamage;
  /** The amount typed, or null when the engine would refuse it. */
  readonly amount: number | null;
  readonly onChange: ChangeTally;
}

/** One imagined opponent: a total and its two buttons per commander, and the loss mark. */
function OpponentTally({ seat, amount, onChange }: OpponentTallyProps) {
  const t = useTranslations("playtest.commanderDamage");

  return (
    <fieldset className="m-0 min-w-0 space-y-1 rounded-lg border-0 bg-[var(--surface-hover)] p-2">
      <legend className="float-left w-full text-xs font-semibold text-[var(--text-primary)]">
        {t("opponent", { number: seat.opponent })}
      </legend>
      {seat.hasLost && (
        <p className="clear-both text-xs font-bold text-[var(--tone-danger)]">{t("lost")}</p>
      )}
      <ul className="clear-both space-y-1">
        {seat.fromCommanders.map((tally) => (
          <CommanderRow
            key={tally.commanderId}
            opponent={seat.opponent}
            tally={tally}
            amount={amount}
            onChange={onChange}
          />
        ))}
      </ul>
    </fieldset>
  );
}

interface CommanderRowProps {
  readonly opponent: number;
  readonly tally: CommanderDamageFromCommander;
  /** The amount typed, or null when the engine would refuse it. */
  readonly amount: number | null;
  readonly onChange: ChangeTally;
}

/** One commander's total against one opponent, with the buttons that add to it and correct it. */
function CommanderRow({
  opponent,
  tally,
  amount,
  onChange,
}: CommanderRowProps) {
  const t = useTranslations("playtest.commanderDamage");
  const commander = useLocalizedDeckName(tally.commanderName);

  return (
    <li className="flex items-center justify-between gap-2 text-xs">
      <span className="min-w-0 truncate text-[var(--text-primary)] tabular-nums">
        {t("fromCommander", { damage: tally.damage, commander })}
      </span>
      <span className="flex shrink-0 gap-2">
        <button
          type="button"
          disabled={
            amount === null || !isDamageCorrection(tally.damage, amount)
          }
          onClick={() =>
            onChange("correctCommanderDamage", opponent, tally.commanderId)
          }
          aria-label={t("correctFrom", { commander, number: opponent })}
          className="rounded px-2 py-1 bg-[var(--surface)] text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
        >
          {t("correct")}
        </button>
        <button
          type="button"
          disabled={amount === null}
          onClick={() =>
            onChange("commanderDamage", opponent, tally.commanderId)
          }
          aria-label={t("recordFrom", { commander, number: opponent })}
          className={cn(
            "rounded px-2 py-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50",
            LOSS_BUTTON_CLASS
          )}
        >
          {t("record")}
        </button>
      </span>
    </li>
  );
}
