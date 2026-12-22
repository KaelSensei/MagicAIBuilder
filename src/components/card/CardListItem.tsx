"use client";
/**
 * One row of a deck zone in the editor's list view: quantity, name, mana
 * value, the row's badges and its move and remove actions.
 *
 * @module card/CardListItem
 */
import { motion } from "framer-motion";
import { useLocale, useTranslations } from "next-intl";
import { X, AlertTriangle, Zap, Bookmark, RefreshCw, Layers, CircleHelp } from "lucide-react";
import { useState } from "react";
import { cn } from "@/components/ui/utils";
import type { DeckCard } from "@/lib/deck/types";
import { CardTooltip } from "@/components/card/CardTooltip";
import { DeckCardOwnershipBadge } from "@/components/collection/DeckCardOwnershipBadge";
import { useLocalizedDeckName } from "@/components/card/LocalizedDeckTextContext";
import { getCardRoleExplanation } from "@/lib/deck/card-role-explanation";
import { formatUsdPrice } from "@/i18n/number-format";
import {
  CardQuantityStepper,
  CardRowActions,
} from "@/components/card/CardRowActions";
import {
  DIMMED_ROW_ICON_BUTTON_CLASS,
  ROW_ICON_BUTTON_CLASS,
  ROW_ICON_BUTTON_SIZE_CLASS,
} from "@/components/card/row-icon-button";
interface CardListItemProps {
  readonly card: DeckCard;
  readonly onRemove?: (id: string) => void;
  readonly onMoveToMaybeboard?: (id: string) => void;
  readonly onMoveToSideboard?: (id: string) => void;
  readonly className?: string;
  readonly showNotes?: boolean;
}

const MOVE_TO_MAYBEBOARD_CLASS = cn(
  DIMMED_ROW_ICON_BUTTON_CLASS,
  "hover:bg-amber-500/20 hover:text-amber-400"
);

const MOVE_TO_SIDEBOARD_CLASS = cn(
  DIMMED_ROW_ICON_BUTTON_CLASS,
  "hover:bg-sky-500/20 hover:text-sky-400"
);

const REMOVE_CLASS = cn(
  ROW_ICON_BUTTON_CLASS,
  "group-hover:opacity-100 hover:bg-red-500/20 hover:text-red-400"
);

/**
 * The "Why <card> is in the deck" button. It is always shown, so it takes
 * the row icon button's box without its hover reveal: 24 px, and 32 px on a
 * touch screen, as the row's other buttons, where it was 20 px (WCAG 2.2
 * SC 2.5.8, https://www.w3.org/TR/WCAG22/#target-size-minimum, read
 * 2026-12-05).
 */
const ROLE_EXPLANATION_BUTTON_CLASS = cn(
  ROW_ICON_BUTTON_SIZE_CLASS,
  "text-[var(--text-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--accent-text)]"
);

/**
 * The row's Turn over text button. It shows on the row's hover, on keyboard
 * focus and on screens without hover, as the row's icon buttons do
 * (`row-icon-button.ts`, WCAG 2.2 SC 2.4.7). Its label makes it wider than
 * 24 px, so only its height has a floor: 24 px, and the 32 px of the row's
 * icon buttons on a touch screen (SC 2.5.8,
 * https://www.w3.org/TR/WCAG22/#target-size-minimum, read 2026-12-04).
 */
const TURN_OVER_BUTTON_CLASS =
  "shrink-0 flex items-center gap-1 min-h-6 [@media(hover:none)]:min-h-8 px-1.5 py-0.5 rounded border border-[var(--line)] text-[var(--text-secondary)] hover:border-[var(--border)] hover:text-[var(--accent-text)] transition-colors text-[0.6875rem] leading-none opacity-0 group-hover:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100";

function TurnOverButton({
  isFlipped,
  frontName,
  backName,
  onFlip,
}: {
  readonly isFlipped: boolean;
  readonly frontName: string;
  readonly backName: string;
  readonly onFlip: (e: React.MouseEvent) => void;
}) {
  const t = useTranslations("card");
  const label = isFlipped
    ? t("showFront", { name: frontName })
    : t("turnOverTo", { name: backName });

  return (
    <button
      type="button"
      onClick={onFlip}
      aria-label={label}
      title={label}
      className={TURN_OVER_BUTTON_CLASS}
    >
      <RefreshCw
        className={cn(
          "w-2.5 h-2.5 transition-transform duration-300",
          isFlipped && "rotate-180"
        )}
      />
      <span>{t("turnOver")}</span>
    </button>
  );
}
function DfcBadge({ isFlexibleLand }: { readonly isFlexibleLand: boolean }) {
  const t = useTranslations("card");

  return (
    <span
      className={cn(
        "shrink-0 text-[0.6875rem] font-bold leading-none px-1 py-0.5 rounded",
        isFlexibleLand
          ? "bg-emerald-600/20 text-emerald-400"
          : "bg-[var(--surface-hover)] text-[var(--text-secondary)]"
      )}
      title={isFlexibleLand ? t("flexibleLand") : t("doubleFaced")}
    >
      {isFlexibleLand ? "△▽ LAND" : "△▽"}
    </span>
  );
}

function CardRoleExplanation({ card }: { readonly card: DeckCard }) {
  const t = useTranslations("card");
  const tBuilder = useTranslations("builder");
  const [isOpen, setIsOpen] = useState(false);
  const explanation = getCardRoleExplanation(card);
  let description: string;

  switch (explanation.kind) {
    case "commander":
      description = t("roleExplanation.commander");
      break;
    case "companion":
      description = t("roleExplanation.companion");
      break;
    case "category":
      description = t("roleExplanation.category", {
        category: tBuilder(`categories.${explanation.category}`),
      });
      break;
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        aria-label={t("roleExplanation.label", { name: card.name })}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={ROLE_EXPLANATION_BUTTON_CLASS}
      >
        <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          role="note"
          className="absolute right-0 top-full z-30 mt-1 w-56 rounded-md border border-[var(--line)] bg-[var(--surface)] p-2 text-xs leading-5 text-[var(--text-secondary)] shadow-xl"
        >
          {description}
        </div>
      )}
    </div>
  );
}
/**
 * A deck card row. Each move or remove button appears only when its handler
 * is passed; the ownership badge appears once the player's collection holds
 * any card.
 */
export function CardListItem({
  card,
  onRemove,
  onMoveToMaybeboard,
  onMoveToSideboard,
  className,
  showNotes = false,
}: CardListItemProps) {
  const t = useTranslations("card");
  const locale = useLocale();
  const tBuilder = useTranslations("builder");
  const [isFlipped, setIsFlipped] = useState(false);
  const isDfc = Boolean(card.cardFaces);
  // Translated front name only: the batch resolves the front face, and the
  // back face is read straight from the English snapshot on flip.
  const localizedName = useLocalizedDeckName(card.name);
  const activeName =
    isDfc && isFlipped ? (card.cardFaces?.[1].name ?? card.name) : localizedName;
  const flip = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsFlipped((p) => !p);
  };
  return (
    <CardTooltip card={card}>
      <motion.div
        className={cn(
          "relative flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--surface-hover)] group transition-colors",
          className
        )}
        layout
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -10 }}
      >
        <CardQuantityStepper card={card} />
        {isDfc && <DfcBadge isFlexibleLand={card.isFlexibleLand ?? false} />}
        <span className="flex-1 text-sm truncate text-[var(--text-primary)]">
          {activeName}
        </span>
        <span className="text-xs text-[var(--text-secondary)] shrink-0">
          {card.cmc > 0 ? card.cmc : "—"}
        </span>
        <CardRoleExplanation card={card} />
        {card.price !== null && (
          <span
            className="shrink-0 text-[0.6875rem] font-medium px-1 py-0.5 rounded bg-emerald-600/20 text-emerald-400 leading-none"
            title={t("priceLabel", {
              price: formatUsdPrice(locale, card.price),
            })}
          >
            {formatUsdPrice(locale, card.price)}
          </span>
        )}
        <DeckCardOwnershipBadge card={card} />
        {card.isGameChanger && (
          <span title={t("gameChanger")}>
            <Zap className="w-3 h-3 text-amber-400" />
          </span>
        )}
        {card.isBanned && (
          <span title={t("banned")}>
            <AlertTriangle className="w-3 h-3 text-red-500" />
          </span>
        )}
        {isDfc && card.cardFaces && (
          <TurnOverButton
            isFlipped={isFlipped}
            frontName={card.cardFaces[0].name}
            backName={card.cardFaces[1].name}
            onFlip={flip}
          />
        )}
        <CardRowActions card={card} showNotes={showNotes} />
        {onMoveToMaybeboard && (
          <button
            type="button"
            onClick={() => onMoveToMaybeboard(card.id)}
            className={MOVE_TO_MAYBEBOARD_CLASS}
            aria-label={t("moveNamedToMaybeboard", { name: card.name })}
            title={tBuilder("zoneMoveTargets.toMaybeboard")}
          >
            <Bookmark className="w-3 h-3" />
          </button>
        )}
        {onMoveToSideboard && (
          <button
            type="button"
            onClick={() => onMoveToSideboard(card.id)}
            className={MOVE_TO_SIDEBOARD_CLASS}
            aria-label={t("moveNamedToSideboard", { name: card.name })}
            title={tBuilder("zoneMoveTargets.toSideboard")}
          >
            <Layers className="w-3 h-3" />
          </button>
        )}
        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(card.id)}
            className={REMOVE_CLASS}
            aria-label={t("removeNamed", { name: card.name })}
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </motion.div>
    </CardTooltip>
  );
}
