"use client";
// Hover tooltip with card details — follows mouse cursor
import {
  useState,
  useCallback,
  useRef,
  cloneElement,
  isValidElement,
  Children,
} from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { useLocale } from "next-intl";
import type { DeckCard } from "@/lib/deck/types";
import { useLocalizedDeckText } from "@/components/card/LocalizedDeckTextContext";
import { formatUsdPrice } from "@/i18n/number-format";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";
import { useIsCardPanelShown } from "@/lib/ui/builder-panels-preferences";

const TOOLTIP_WIDTH = 223;
const TOOLTIP_HEIGHT = 334; // image 310 + price row
const OFFSET_X = 16;

/** What the preview shows of a card. */
type PreviewedCard = Pick<DeckCard, "name" | "imageUri" | "price">;

interface CardTooltipProps {
  readonly card: PreviewedCard;
  readonly children: React.ReactNode;
}

interface Position {
  readonly x: number;
  readonly y: number;
}

/**
 * The preview itself. It gives way to the card panel, which shows the same card
 * larger and in place (I-37 requirement 6.1); only the row under the pointer
 * draws one, so opening the panel draws no other row again.
 */
function CardPreview({
  card,
  pos,
}: {
  readonly card: PreviewedCard;
  readonly pos: Position;
}) {
  const locale = useLocale();
  // The translated printing's own image when the deck surface has one —
  // a French viewer sees the French card, not English art with a caption.
  const localized = useLocalizedDeckText(card.name);
  if (useIsCardPanelShown()) return null;
  return createPortal(
    <div
      className="pointer-events-none fixed z-9999 overflow-hidden rounded-[var(--lumen-radius-lg)] border border-[var(--line)] bg-[var(--surface)] shadow-[var(--lumen-shadow-lg)]"
      style={{
        left: pos.x,
        top: pos.y,
        width: TOOLTIP_WIDTH,
        height: TOOLTIP_HEIGHT,
      }}
    >
      <Image
        src={normalizeScryfallImageUrl(localized?.imageUri ?? card.imageUri)}
        alt={localized?.name ?? card.name}
        width={223}
        height={310}
        unoptimized
      />
      {card.price != null && (
        <div className="p-2 bg-(--surface) text-xs text-(--text-secondary)">
          <span className="text-(--accent-text)">
            {formatUsdPrice(locale, card.price)}
          </span>
        </div>
      )}
    </div>,
    document.body
  );
}

/**
 * Whether the pointer is on something the row has opened and that is drawn
 * elsewhere, such as a dialog. React counts a portal as inside the row, so it
 * tells the row of the pointer's moves there too.
 */
function isOnPortal({ currentTarget, target }: React.MouseEvent): boolean {
  return target instanceof Node && !currentTarget.contains(target);
}

/** Shows a card's image and price beside the pointer that rests on `children`. */
export function CardTooltip({ card, children }: CardTooltipProps) {
  const [pos, setPos] = useState<Position | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const computePos = useCallback((e: React.MouseEvent) => {
    const x = Math.min(
      e.clientX + OFFSET_X,
      globalThis.innerWidth - TOOLTIP_WIDTH - 8
    );
    const y = Math.min(
      Math.max(e.clientY - TOOLTIP_HEIGHT / 2, 8),
      globalThis.innerHeight - TOOLTIP_HEIGHT - 8
    );
    return { x, y };
  }, []);

  const handleMouseEnter = useCallback(
    (e: React.MouseEvent) => {
      if (isOnPortal(e)) return;
      const p = computePos(e);
      timerRef.current = setTimeout(() => setPos(p), 300);
    },
    [computePos]
  );

  const handleMouseLeave = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPos(null);
  }, []);

  // A dialog that opens under a still pointer covers the row without a mouse
  // leave: the first move over the dialog takes the preview away.
  const handleMouseOver = useCallback(
    (e: React.MouseEvent) => {
      if (isOnPortal(e)) handleMouseLeave();
    },
    [handleMouseLeave]
  );

  const child = Children.only(children);
  const trigger = isValidElement(child)
    ? cloneElement(
        child as React.ReactElement<React.HTMLAttributes<HTMLElement>>,
        {
          onMouseEnter: handleMouseEnter,
          onMouseLeave: handleMouseLeave,
          onMouseOver: handleMouseOver,
          // A press opens something of the row's own, such as the printing
          // selector. React counts a portalled dialog as inside the row, so
          // moving onto it fires no mouse leave, and the preview, drawn above
          // everything, would stay over the dialog.
          onPointerDown: handleMouseLeave,
        }
      )
    : child;

  return (
    <>
      {trigger}
      {pos && <CardPreview card={card} pos={pos} />}
    </>
  );
}
