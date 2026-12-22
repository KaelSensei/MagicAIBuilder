"use client";
/**
 * One permanent on the battlefield: its card, its counters, and either its own buttons or, while
 * the player selects several permanents, a checkbox that covers the whole card.
 *
 * Context: playtest, the UI. `BattlefieldZone` draws one per permanent. The buttons keep the
 * 24 px floor with a mouse; `PlaytestDialog` makes them 44 px on a touch screen.
 *
 * @module components/playtest/BattlefieldPermanent
 */
import { useTranslations } from "next-intl";
import { Copy, RotateCcw } from "lucide-react";
import { useLocalizeDeckCard } from "@/components/card/LocalizedDeckTextContext";
import { playtestCardAttributes } from "@/components/playtest/key-targets";
import { PlaytestCardImage } from "@/components/playtest/PlaytestCardImage";
import { MIN_TARGET_SIZE, TOUCH_MIN_WIDTH } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { BattlefieldCard } from "@/lib/playtest/engine";
import { CARD_BACK_URL } from "@/lib/scryfall/images";

/** What the player can do with one permanent. */
export interface PermanentActions {
  readonly onTap: (cardId: string) => void;
  readonly onAddCounter: (cardId: string, amount: number) => void;
  readonly onCreateCopy: (cardId: string) => void;
  readonly onRemove: (cardId: string) => void;
}

/** Whether the permanent is selected, and what turns it, while the player is selecting. */
export interface PermanentChoice {
  readonly isSelected: boolean;
  readonly onToggle: (cardId: string) => void;
}

interface BattlefieldPermanentProps {
  readonly card: BattlefieldCard;
  readonly actions: PermanentActions;
  /** Set while the player is selecting; replaces the permanent's own buttons. */
  readonly choice?: PermanentChoice;
}

const ACTION_CLASS = cn(
  MIN_TARGET_SIZE,
  TOUCH_MIN_WIDTH,
  "gap-0.5 rounded px-1.5 py-1 text-[0.6875rem] transition-colors"
);
const QUIET_CLASS =
  "bg-[var(--surface-hover)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]";
const ADD_CLASS = "bg-green-600/20 text-green-300 hover:bg-green-600/40";
const TAKE_AWAY_CLASS = "bg-red-600/20 text-red-300 hover:bg-red-600/40";

/**
 * The data attributes of one permanent: its test id, whether it is tapped, and the marker the
 * playtest's move keys find the focused card by.
 */
function permanentAttributes(card: BattlefieldCard) {
  return {
    "data-testid": `battlefield-card-${card.id}`,
    "data-tapped": card.tapped ? "true" : "false",
    ...playtestCardAttributes(card.id, "battlefield"),
  };
}

/** The permanent; a tapped one is turned and faded, a selected one is outlined and ticked. */
export function BattlefieldPermanent({
  card,
  actions,
  choice,
}: BattlefieldPermanentProps) {
  const localize = useLocalizeDeckCard();
  const { name, imageUri } = localize(card);

  return (
    <div
      {...permanentAttributes(card)}
      className={cn(
        "relative overflow-hidden rounded-lg border border-[var(--line)] bg-[var(--surface-hover)] transition-all",
        card.tapped && "rotate-6 opacity-70",
        choice?.isSelected &&
          "border-[var(--accent)] ring-2 ring-[var(--accent)]"
      )}
    >
      <div className="relative aspect-[63/88] overflow-hidden">
        <PlaytestCardImage
          src={imageUri || CARD_BACK_URL}
          alt={name}
          className="h-full"
        />
      </div>
      <div className="space-y-2 p-2">
        <p className="truncate text-xs font-medium text-[var(--text-primary)]">
          {name}
        </p>
        {card.counters > 0 && (
          <span className="inline-block rounded bg-[var(--accent-soft)] px-2 py-0.5 text-xs font-bold text-[var(--accent-text)]">
            +{card.counters}
          </span>
        )}
        {!choice && <PermanentButtons card={card} name={name} {...actions} />}
      </div>
      {choice && <PermanentCheckbox card={card} name={name} {...choice} />}
    </div>
  );
}

/** The permanent's own buttons, each named after its card. */
function PermanentButtons({
  card,
  name,
  onTap,
  onAddCounter,
  onCreateCopy,
  onRemove,
}: PermanentActions & {
  readonly card: BattlefieldCard;
  readonly name: string;
}) {
  const t = useTranslations("playtest.battlefield");

  return (
    <div className="flex flex-wrap gap-1">
      <button
        type="button"
        onClick={() => onTap(card.id)}
        aria-label={t(card.tapped ? "untapCard" : "tapCard", { name })}
        className={cn(ACTION_CLASS, QUIET_CLASS)}
      >
        <RotateCcw size={10} aria-hidden="true" />
        {t(card.tapped ? "untap" : "tap")}
      </button>
      <button
        type="button"
        onClick={() => onAddCounter(card.id, 1)}
        aria-label={t("addCounterTo", { name })}
        className={cn(ACTION_CLASS, ADD_CLASS)}
      >
        +1
      </button>
      <button
        type="button"
        onClick={() => onAddCounter(card.id, -1)}
        aria-label={t("removeCounterFrom", { name })}
        className={cn(ACTION_CLASS, TAKE_AWAY_CLASS)}
      >
        -1
      </button>
      <button
        type="button"
        onClick={() => onCreateCopy(card.id)}
        aria-label={t("copyCard", { name })}
        className={cn(ACTION_CLASS, QUIET_CLASS)}
      >
        <Copy size={10} aria-hidden="true" />
        {t("copy")}
      </button>
      <button
        type="button"
        onClick={() => onRemove(card.id)}
        aria-label={t("removeCard", { name })}
        className={cn(ACTION_CLASS, TAKE_AWAY_CLASS)}
      >
        {t("remove")}
      </button>
    </div>
  );
}

/** A checkbox whose label covers the card, so the whole card is the target. */
function PermanentCheckbox({
  card,
  name,
  isSelected,
  onToggle,
}: PermanentChoice & {
  readonly card: BattlefieldCard;
  readonly name: string;
}) {
  const t = useTranslations("playtest.battlefield");

  return (
    <label className="absolute inset-0 z-10 cursor-pointer p-2">
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onToggle(card.id)}
        aria-label={t("selectCard", {
          name,
          tapped: card.tapped ? "yes" : "no",
        })}
        className="h-6 w-6 accent-[var(--accent)]"
      />
    </label>
  );
}
