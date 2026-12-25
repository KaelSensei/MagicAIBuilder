"use client";
/**
 * One card of the Game Changers and banlist grid: the card itself, whole, at
 * grid size. The card face already carries its name and type, so the tile adds
 * nothing to it. The whole tile is a button that opens the zoom of that card.
 *
 * Rules reference context, `ui/`. Presentational: the page decides which cards
 * to show and what the zoom does.
 *
 * @module rules-reference/ui/CardTile
 */
import { useTranslations } from "next-intl";
import { getCardGridImageUri } from "@/modules/rules-reference/ui/card-image";
import { resolveLocalizedText } from "@/lib/scryfall/localized";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** What one grid tile shows and what it does when pressed. */
export interface CardTileProps {
  readonly card: ScryfallCard;
  /** Called with the tile's card when the visitor clicks it. */
  readonly onClickZoom: (card: ScryfallCard) => void;
  /** Whether the tile is on screen as the page opens: its image then loads first. */
  readonly loadsFirst?: boolean;
}

/**
 * A grid tile for one card, labelled "View <name>" for assistive technology and
 * showing the "no image" placeholder when Scryfall lists no image.
 */
export function CardTile({
  card,
  onClickZoom,
  loadsFirst = false,
}: CardTileProps) {
  const t = useTranslations("rules");
  const imageUri = getCardGridImageUri(card);
  const text = resolveLocalizedText(card);

  return (
    <button
      type="button"
      className="group block aspect-[63/88] w-full cursor-pointer overflow-hidden rounded-[var(--radius-card)] bg-[var(--surface-elevated)]"
      onClick={() => onClickZoom(card)}
      aria-label={t("zoom.viewCard", { name: text.name })}
    >
      {imageUri !== null ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={imageUri}
          alt={text.name}
          className="h-full w-full object-cover transition-[filter] duration-200 group-hover:brightness-110"
          loading={loadsFirst ? "eager" : "lazy"}
          fetchPriority={loadsFirst ? "high" : undefined}
        />
      ) : (
        <span className="flex h-full w-full flex-col items-center justify-center gap-1 p-3 text-center text-xs text-[var(--text-secondary)]">
          <span className="text-sm text-[var(--text-primary)]">
            {text.name}
          </span>
          {t("zoom.noImage")}
        </span>
      )}
    </button>
  );
}
