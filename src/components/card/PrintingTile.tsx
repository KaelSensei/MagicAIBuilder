"use client";
/**
 * One printing in the printing selector: its picture, which is the button that chooses it, then its
 * set and number, its price, the copies owned, and the mark of the player's pin or of their rule's
 * pick, then the buttons that pin it and put it on the wanted list (I-57 requirements 5.2 and 7.3,
 * I-56 requirement 2.4).
 *
 * Card catalog (ui). The button is named by the card, the set and the number; what is under the
 * picture describes it, so a screen reader hears the same facts. Not responsible for: which
 * printing the rule picks (`hooks/useRulePick.ts`).
 *
 * @module components/card/PrintingTile
 */
import { memo, useId, type Ref } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Check, Pin, PinOff, Star } from "lucide-react";
import Image from "next/image";
import { Button } from "@/components/ui/Button";
import { formatUsdPrice } from "@/i18n/number-format";
import { listedPriceOf, type ListedPrice } from "@/lib/printing/listed-price";
import { getCardImageUri } from "@/lib/scryfall/images";
import { resolveLocalizedText } from "@/lib/scryfall/localized";
import type { ScryfallCard } from "@/lib/scryfall/types";
import { usePrintingLabels } from "./use-printing-label";

interface PrintingTileProps {
  readonly printing: ScryfallCard;
  /** Copies in the player's collection, foil ones included. */
  readonly owned: number;
  readonly isPreviewed: boolean;
  readonly isRulePick: boolean;
  /** Whether the player pinned this printing. */
  readonly isPinned: boolean;
  /** The button, for a caller that gives it focus. */
  readonly buttonRef?: Ref<HTMLButtonElement>;
  readonly onPreview: (printingId: string) => void;
  readonly onChoose: (printing: ScryfallCard) => void;
  /** Pins this printing or removes its pin; left out where a player cannot. */
  readonly onTogglePin?: (printing: ScryfallCard, isPinned: boolean) => void;
  /** Puts this printing on the wanted list; left out where a player cannot. */
  readonly onWant?: (printing: ScryfallCard) => void;
}

/** Pins the printing, or removes its pin. */
function PinButton({
  place,
  isPinned,
  onPress,
}: {
  /** The printing in words, which tells one button from the next. */
  readonly place: string;
  readonly isPinned: boolean;
  readonly onPress: () => void;
}) {
  const t = useTranslations("card.printing");
  const action = isPinned ? "unpin" : "pin";
  const Icon = isPinned ? PinOff : Pin;
  return (
    <Button
      variant="ghost"
      aria-label={t(`${action}Named`, { printing: place })}
      className="mt-auto px-1 py-1 text-xs"
      onClick={onPress}
    >
      <Icon className="size-3.5 shrink-0" aria-hidden="true" />
      {t(action)}
    </Button>
  );
}

/** Puts the printing on the wanted list; nothing where a player cannot. */
function WantButton({
  place,
  printing,
  onWant,
}: Pick<PrintingTileProps, "printing" | "onWant"> & {
  readonly place: string;
}) {
  const t = useTranslations("card.printing.want");
  if (!onWant) return null;
  return (
    <Button
      variant="ghost"
      aria-label={t("named", { printing: place })}
      className="px-1 py-1 text-xs"
      onClick={() => onWant(printing)}
    >
      <Star className="size-3.5 shrink-0" aria-hidden="true" />
      {t("action")}
    </Button>
  );
}

/** The price in words; the finish is said when it is not the ordinary one. */
function usePriceText(price: ListedPrice | null): string {
  const t = useTranslations("card.printing");
  const locale = useLocale();
  if (price === null) return t("noPrice");
  const amount = formatUsdPrice(locale, price.usd);
  switch (price.finish) {
    case "nonfoil":
      return amount;
    case "foil":
      return t("foilPrice", { price: amount });
    case "etched":
      return t("etchedPrice", { price: amount });
    default: {
      const unknownFinish: never = price.finish;
      return unknownFinish;
    }
  }
}

/** The mark on a tile: the player's own pin counts before what their rule picks. */
function markOf({
  isPinned,
  isRulePick,
}: Pick<PrintingTileProps, "isPinned" | "isRulePick">) {
  if (isPinned) return "pinned";
  return isRulePick ? "rulePick" : null;
}

/** Memoized: moving the pointer over a list of hundreds redraws two tiles, not all of them. */
export const PrintingTile = memo(function PrintingTile({
  printing,
  owned,
  isPreviewed,
  isRulePick,
  isPinned,
  buttonRef,
  onPreview,
  onChoose,
  onTogglePin,
  onWant,
}: PrintingTileProps) {
  const t = useTranslations("card.printing");
  const tOwnership = useTranslations("collection.ownership");
  const labels = usePrintingLabels();
  const price = usePriceText(listedPriceOf(printing));
  const factsId = useId();
  const { name } = resolveLocalizedText(printing);
  const place = labels.long(printing);
  const preview = () => onPreview(printing.id);
  const mark = markOf({ isPinned, isRulePick });
  const MarkIcon = isPinned ? Pin : Check;
  return (
    <div className="flex min-w-0 flex-col gap-1.5">
      <button
        ref={buttonRef}
        type="button"
        aria-label={place ? `${name} — ${place}` : name}
        aria-describedby={factsId}
        onClick={() => onChoose(printing)}
        onMouseEnter={preview}
        onFocus={preview}
        className="relative rounded-[4.75%] overflow-hidden border-2 transition-all"
        style={{
          borderColor: isPreviewed ? "var(--accent)" : "transparent",
          transform: isPreviewed ? "scale(1.04)" : "scale(1)",
          boxShadow: isPreviewed ? "0 0 12px var(--accent)40" : "none",
        }}
      >
        <Image
          src={getCardImageUri(printing, "grid")}
          // The button around it names the printing.
          alt=""
          width={220}
          height={308}
          className="block w-full h-auto"
          unoptimized
        />
      </button>
      <div className="space-y-0.5 text-center text-[0.6875rem] break-words text-(--text-secondary)">
        <p>{labels.short(printing)}</p>
        <div id={factsId} className="space-y-0.5">
          {mark && (
            <p className="font-medium text-(--accent-text)">
              <MarkIcon
                className="mr-0.5 inline size-3 align-[-0.125em]"
                aria-hidden="true"
              />
              {t(mark)}
            </p>
          )}
          <p>{price}</p>
          {owned > 0 && (
            <p className="font-medium text-[var(--tone-success)]">
              {tOwnership("ownedCount", { count: owned })}
            </p>
          )}
        </div>
      </div>
      {onTogglePin && (
        <PinButton
          place={place || name}
          isPinned={isPinned}
          onPress={() => onTogglePin(printing, isPinned)}
        />
      )}
      <WantButton place={place || name} printing={printing} onWant={onWant} />
    </div>
  );
});
