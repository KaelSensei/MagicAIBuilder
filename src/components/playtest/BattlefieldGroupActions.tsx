"use client";
/**
 * The bar that acts on every selected permanent at once: tap, untap, or send them to the hand,
 * the graveyard or exile together (I-07, US-07-115).
 *
 * Context: playtest, the UI. `BattlefieldZone` shows it while the player is selecting. It sticks
 * to the bottom edge of the screen while the battlefield scrolls, so a thumb reaches it from any
 * card.
 * Not responsible for: the selection (`useBattlefieldSelection`) or the moves
 * (`lib/playtest/engine/permanent-group.ts`).
 *
 * @module components/playtest/BattlefieldGroupActions
 */
import { useTranslations } from "next-intl";
import type { BattlefieldSelection } from "@/components/playtest/useBattlefieldSelection";
import { Button } from "@/components/ui/Button";
import { cn } from "@/components/ui/utils";
import type { BattlefieldCard } from "@/lib/playtest/engine";

/** Each destination and its button's message, in the order the bar shows them. */
const DESTINATIONS = [
  { to: "hand", label: "toHand" },
  { to: "graveyard", label: "toGraveyard" },
  { to: "exile", label: "toExile" },
] as const;

/** Narrow side padding, so three labels fit side by side at 360 px, in French too. */
const ACTION_CLASS = "px-1 py-1.5 text-xs sm:px-3";

interface BattlefieldGroupActionsProps {
  readonly battlefield: readonly BattlefieldCard[];
  readonly selection: BattlefieldSelection;
}

/**
 * How many permanents are selected, and the actions on them. An action that would change
 * nothing is disabled: every action with nothing selected, Tap when each one is tapped already
 * (CR 701.26a) and Untap when none is (CR 701.26b).
 */
export function BattlefieldGroupActions({
  battlefield,
  selection,
}: BattlefieldGroupActionsProps) {
  const t = useTranslations("playtest.battlefield");
  const { selectedIds: cardIds, selectAll, stop, dispatch } = selection;
  const selected = new Set(cardIds);
  const canTurn = (tapped: boolean): boolean =>
    battlefield.some((card) => selected.has(card.id) && card.tapped !== tapped);

  return (
    <fieldset
      aria-label={t("selection")}
      className="sticky bottom-0 z-20 m-0 min-w-0 space-y-2 rounded-[var(--radius-control)] border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--lumen-shadow-md)]"
    >
      <div className="flex items-center gap-1">
        <output className="mr-auto min-w-0 text-xs text-[var(--text-primary)] tabular-nums">
          {t("selected", { count: cardIds.length })}
        </output>
        <Button variant="ghost" className={ACTION_CLASS} onClick={selectAll}>
          {t("selectAll")}
        </Button>
        <Button variant="ghost" className={ACTION_CLASS} onClick={stop}>
          {t("done")}
        </Button>
      </div>
      <div className="grid grid-cols-6 gap-2 sm:flex sm:flex-wrap">
        {[true, false].map((tapped) => (
          <Button
            key={String(tapped)}
            variant="secondary"
            className={cn(ACTION_CLASS, "col-span-3")}
            disabled={!canTurn(tapped)}
            onClick={() => dispatch({ type: "setTapped", cardIds, tapped })}
          >
            {t(tapped ? "tap" : "untap")}
          </Button>
        ))}
        {DESTINATIONS.map(({ to, label }) => (
          <Button
            key={to}
            variant="secondary"
            className={cn(ACTION_CLASS, "col-span-2")}
            disabled={cardIds.length === 0}
            onClick={() => dispatch({ type: "movePermanents", cardIds, to })}
          >
            {t(label)}
          </Button>
        ))}
      </div>
    </fieldset>
  );
}
