"use client";
/**
 * One row of a deck zone in the editor's list view: quantity, name, mana
 * value, the row's badges and its move and remove actions.
 *
 * On a phone, and on a touch tablet whose builder shows two panels, the row is
 * a stacked one (`stacked-row` in `globals.css`; `line-row` is every other
 * width): the name, on up to two lines, over the mana value, the price and the
 * badges. The actions, up to eight targets of
 * 44 px, wait behind one button and open on lines of their own; on one line
 * they left the name no width at all (I-117 requirements 1.3 and 6.1).
 *
 * @module card/CardListItem
 */
import { motion } from "@/components/ui/motion";
import { useLocale, useTranslations } from "next-intl";
import {
  X,
  AlertTriangle,
  Zap,
  Bookmark,
  RefreshCw,
  Layers,
  CircleHelp,
  ChevronDown,
  FileText,
} from "lucide-react";
import { useId, useState } from "react";
import { cn } from "@/components/ui/utils";
import type { DeckFormat } from "@/lib/deck/formats";
import { isGameChangerInFormat } from "@/lib/deck/game-changer-mark";
import type { DeckCard } from "@/lib/deck/types";
import { CardTooltip } from "@/components/card/CardTooltip";
import { DeckCardOwnershipBadge } from "@/components/collection/DeckCardOwnershipBadge";
import {
  useLocalizedDeckName,
  useLocalizedFaces,
} from "@/components/card/LocalizedDeckTextContext";
import { getCardRoleExplanation } from "@/lib/deck/card-role-explanation";
import { formatUsdPrice } from "@/i18n/number-format";
import {
  CardQuantityStepper,
  CardRowActions,
} from "@/components/card/CardRowActions";
import {
  DIMMED_ROW_ICON_BUTTON_CLASS,
  PHONE_ROW_TARGETS_CLASS,
  ROW_ICON_BUTTON_CLASS,
  ROW_ICON_BUTTON_SIZE_CLASS,
} from "@/components/card/row-icon-button";
interface CardListItemProps {
  readonly card: DeckCard;
  /** The deck's format: without it, the row carries no Game Changer mark. */
  readonly format?: DeckFormat;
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
  const name = useLocalizedDeckName(card.name);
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
    <div className="relative shrink-0 stacked-row:group-data-[actions=closed]:hidden">
      <button
        type="button"
        aria-label={t("roleExplanation.label", { name })}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className={ROLE_EXPLANATION_BUTTON_CLASS}
      >
        <CircleHelp className="h-3.5 w-3.5" aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          role="note"
          className="absolute right-0 top-full z-30 mt-1 w-56 stacked-row:left-0 stacked-row:right-auto rounded-md border border-[var(--line)] bg-[var(--surface)] p-2 text-xs leading-5 text-[var(--text-secondary)] shadow-xl"
        >
          {description}
        </div>
      )}
    </div>
  );
}

/** Opens and closes the actions of a stacked row; a row on one line shows them all. */
function PhoneActionsButton({
  cardName,
  isOpen,
  panelId,
  onToggle,
}: {
  readonly cardName: string;
  readonly isOpen: boolean;
  readonly panelId: string;
  readonly onToggle: () => void;
}) {
  const t = useTranslations("card");
  return (
    <button
      type="button"
      aria-label={t("rowActionsNamed", { name: cardName })}
      aria-expanded={isOpen}
      aria-controls={panelId}
      onClick={onToggle}
      className={cn(ROLE_EXPLANATION_BUTTON_CLASS, "line-row:hidden")}
    >
      <ChevronDown
        className={cn("h-4 w-4", isOpen && "rotate-180")}
        aria-hidden="true"
      />
    </button>
  );
}

/**
 * A deck card row. Each move or remove button appears only when its handler
 * is passed; the ownership badge appears once the player's collection holds
 * any card.
 */
export function CardListItem({
  card,
  format,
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
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsId = useId();
  const faces = useLocalizedFaces(card);
  const localizedName = useLocalizedDeckName(card.name);
  const activeName = faces && isFlipped ? faces[1].name : localizedName;
  const flip = (e: React.MouseEvent) => {
    e.stopPropagation();
    setIsFlipped((p) => !p);
  };
  return (
    <CardTooltip card={card}>
      <motion.div
        className={cn(
          "relative flex items-center gap-2 px-2 py-1.5 rounded hover:bg-[var(--surface-hover)] group transition-colors",
          "stacked-row:flex-wrap stacked-row:gap-1 stacked-row:px-1",
          PHONE_ROW_TARGETS_CLASS,
          className
        )}
        data-actions={actionsOpen ? "open" : "closed"}
        layout
        initial={{ opacity: 0, x: -10 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -10 }}
      >
        <CardQuantityStepper card={card} />
        {/* One box on a phone, the name over the rest; on a wider row, `contents` leaves each part to the row. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-2 gap-y-0.5 line-row:contents">
          {faces && <DfcBadge isFlexibleLand={card.isFlexibleLand ?? false} />}
          <span className="text-sm text-[var(--text-primary)] stacked-row:order-first stacked-row:line-clamp-2 stacked-row:basis-full stacked-row:wrap-anywhere line-row:flex-1 line-row:truncate">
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
          {format && isGameChangerInFormat(card, format) && (
            <span title={t("gameChanger")}>
              <Zap className="w-3 h-3 text-amber-400" />
            </span>
          )}
          {card.isBanned && (
            <span title={t("banned")}>
              <AlertTriangle className="w-3 h-3 text-red-500" />
            </span>
          )}
          {showNotes && card.notes && (
            <span title={card.notes} className="line-row:hidden">
              <FileText className="h-3 w-3 text-amber-400" aria-hidden="true" />
              <span className="sr-only">{card.notes}</span>
            </span>
          )}
        </div>
        <PhoneActionsButton
          cardName={localizedName}
          isOpen={actionsOpen}
          panelId={actionsId}
          onToggle={() => setActionsOpen((open) => !open)}
        />
        <div
          id={actionsId}
          className={cn(
            "line-row:contents",
            actionsOpen
              ? "stacked-row:order-1 stacked-row:flex stacked-row:basis-full stacked-row:flex-wrap stacked-row:items-center stacked-row:[&>button]:opacity-100"
              : "stacked-row:hidden"
          )}
        >
          {faces && (
            <TurnOverButton
              isFlipped={isFlipped}
              frontName={faces[0].name}
              backName={faces[1].name}
              onFlip={flip}
            />
          )}
          <CardRowActions card={card} showNotes={showNotes} />
          {onMoveToMaybeboard && (
            <button
              type="button"
              onClick={() => onMoveToMaybeboard(card.id)}
              className={MOVE_TO_MAYBEBOARD_CLASS}
              aria-label={t("moveNamedToMaybeboard", { name: localizedName })}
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
              aria-label={t("moveNamedToSideboard", { name: localizedName })}
              title={tBuilder("zoneMoveTargets.toSideboard")}
            >
              <Layers className="w-3 h-3" />
            </button>
          )}
        </div>
        {onRemove && (
          <button
            type="button"
            onClick={() => onRemove(card.id)}
            className={REMOVE_CLASS}
            aria-label={t("removeNamed", { name: localizedName })}
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </motion.div>
    </CardTooltip>
  );
}
