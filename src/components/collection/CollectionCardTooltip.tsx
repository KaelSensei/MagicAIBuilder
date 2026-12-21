"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import type { CollectionCard } from "@/lib/collection/types";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";

const TOOLTIP_WIDTH = 223;
const TOOLTIP_HEIGHT = 334; // image 310 + price row
const OFFSET_X = 16;

interface CollectionCardTooltipProps {
  readonly card: Pick<CollectionCard, "imageUri" | "name" | "price">;
  readonly children: React.ReactNode;
}

export function CollectionCardTooltip({ card, children }: CollectionCardTooltipProps) {
  const t = useTranslations("card");
  const format = useFormatter();
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const computePos = useCallback((e: React.MouseEvent) => {
    const x = Math.min(e.clientX + OFFSET_X, globalThis.innerWidth - TOOLTIP_WIDTH - 8);
    const y = Math.min(
      Math.max(e.clientY - TOOLTIP_HEIGHT / 2, 8),
      globalThis.innerHeight - TOOLTIP_HEIGHT - 8
    );
    return { x, y };
  }, []);

  const handleMouseEnter = useCallback(
    (e: React.MouseEvent) => {
      if (!card.imageUri) return;
      const p = computePos(e);
      timerRef.current = setTimeout(() => setPos(p), 250);
    },
    [card.imageUri, computePos]
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent) => {
      if (pos) setPos(computePos(e));
    },
    [pos, computePos]
  );

  const handleMouseLeave = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setPos(null);
  }, []);

  return (
    <>
      {/* A hover trigger only: it must not take over the children's name, which
          `role="img"` did by making them presentational. The preview image
          below carries the "Preview of …" name instead. It may shrink in a
          flex row, so a long name can end in an ellipsis (I-117). */}
      <span
        className="min-w-0"
        onMouseEnter={handleMouseEnter}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
      >
        {children}
      </span>
      {pos &&
        createPortal(
          <div
            className="fixed z-9999 pointer-events-none rounded-lg overflow-hidden shadow-2xl border border-(--border)"
            style={{ left: pos.x, top: pos.y }}
          >
            <Image
              src={normalizeScryfallImageUrl(card.imageUri)}
              alt={t("previewOf", { name: card.name })}
              width={223}
              height={310}
              unoptimized
            />
            {card.price != null && (
              <div className="p-2 bg-(--surface) text-xs text-(--text-secondary)">
                <span className="text-(--accent-text)">
                  {format.number(card.price, { style: "currency", currency: "USD" })}
                </span>
              </div>
            )}
          </div>,
          document.body
        )}
    </>
  );
}

