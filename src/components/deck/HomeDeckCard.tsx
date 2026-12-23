"use client";
/**
 * One deck in the grid view of My Decks (`/decks`): the commander's art, whole,
 * with the caption under it: name, bracket tag, commander, colours, card count
 * against the format's size and last update. Duplicate and Delete sit beside
 * its link.
 *
 * Deck building (ui). The bracket tag shows a bracket the owner chose, never
 * the estimate, which only the builder computes: the target, titled "Target"
 * (I-77 11.2), or a bracket set by hand, with a ⚙ and its own title (1.6).
 *
 * @module deck/HomeDeckCard
 */
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Layers } from "lucide-react";
import { deckSizeRuleInFormat, formatDeckCount } from "@/lib/deck/deck-size";
import { getFormatConfig } from "@/lib/deck/formats";
import { deckCardCount } from "@/lib/deck/store-factories";
import type { Deck } from "@/lib/deck/types";
import { COLOR_SYMBOLS } from "@/lib/mana/colors";
import { manaSymbolSvgUrl } from "@/lib/scryfall/constants";
import { normalizeScryfallImageUrl } from "@/lib/scryfall/images";
import { BRACKET_TAG } from "./bracket-badge-styles";
import { DeckCardActions } from "./DeckCardActions";

interface HomeDeckCardProps {
  readonly deck: Deck;
  readonly onDelete: (e: React.MouseEvent, id: string) => void;
  readonly onDuplicate: (e: React.MouseEvent, id: string) => void;
  readonly deletingId: string | null;
  readonly duplicatingId: string | null;
}

type HomeDeckManaColor = "W" | "U" | "B" | "R" | "G" | "C";

/**
 * Resolve the ordered mana symbols shown on a deck card from commander and partner identity.
 *
 * @param deck Deck shown on the home page.
 * @returns Unique mana symbols in WUBRG order, or `["C"]` for colorless commanders.
 */
export function getDeckPresentationManaColors(
  deck: Deck
): readonly HomeDeckManaColor[] {
  if (!deck.commander) {
    return [];
  }

  const identity = [
    ...deck.commander.colorIdentity,
    ...(deck.partner?.colorIdentity ?? []),
  ];

  const symbols = new Set(identity.map((color) => color.toUpperCase()));
  const ordered = COLOR_SYMBOLS.filter((color) => symbols.has(color));

  return ordered.length > 0 ? ordered : ["C"];
}

/**
 * One deck on `/decks`: its name links to the builder, and the card around it
 * shows the commander art, the counter, the bracket and the colour pips.
 *
 * @param props.onDelete Called with the click and the deck id; never navigates.
 * @param props.onDuplicate Called with the click and the deck id; never navigates.
 * @param props.deletingId The deck whose deletion is in flight, if any.
 * @param props.duplicatingId The deck whose duplication is in flight, if any.
 */
export function HomeDeckCard({
  deck,
  onDelete,
  onDuplicate,
  deletingId,
  duplicatingId,
}: HomeDeckCardProps) {
  const artUri = deck.commander?.artCropUri;
  const bracket = deck.manualBracket ?? deck.targetBracket;
  const isManual = Boolean(deck.manualBracket);
  const manaColors = useMemo(() => getDeckPresentationManaColors(deck), [deck]);
  const t = useTranslations("deck");
  const tBuilder = useTranslations("builder");
  const format = useFormatter();
  // The deck list table's counter, against the deck's own size rule.
  const rule = deckSizeRuleInFormat(deck);
  const counter = formatDeckCount(deckCardCount(deck), rule, " / ");

  // The link wraps the deck name only and stretches over the card through its
  // ::after box, so a click anywhere outside the actions still opens the deck;
  // the actions are its siblings (WCAG 4.1.2). The wrapper draws the link's
  // focus outline, the shared --focus-ring one, around the whole card.
  return (
    <div
      className="group relative h-full rounded-[var(--lumen-radius-lg)] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-[var(--focus-ring)]"
      data-testid="deck-card"
    >
      {/* Nothing is written over the art, so it needs no scrim and the
          illustration stays whole. 11 / 8 is the ratio of a Scryfall art crop. */}
      <div className="aspect-[11/8] overflow-hidden rounded-[var(--lumen-radius-lg)] bg-[var(--surface-elevated)]">
        {artUri ? (
          // Lazy: the library lists every deck, and most are below the window.
          // eslint-disable-next-line @next/next/no-img-element -- Scryfall serves the sized WebP already
          <img
            data-testid="deck-art"
            loading="lazy"
            src={normalizeScryfallImageUrl(artUri)}
            alt=""
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
          />
        ) : (
          <div className="flex h-full items-center justify-center">
            <Layers
              className="h-6 w-6 text-[var(--border)]"
              aria-hidden="true"
            />
          </div>
        )}
      </div>

      <div data-testid="deck-identity" className="pt-3">
        <div className="flex items-baseline gap-2">
          <h3 className="min-w-0 flex-1 truncate text-[15px] leading-5 font-semibold text-[var(--text-primary)]">
            <Link
              href={`/builder/${deck.id}`}
              className="after:absolute after:inset-0 focus-visible:outline-none"
            >
              {deck.name}
            </Link>
          </h3>
          {deck.isAIGenerated && (
            <span className="shrink-0 text-xs font-medium text-[var(--text-secondary)]">
              {t("card.aiBadge")}
            </span>
          )}
          <span
            className={`shrink-0 rounded border px-1 text-xs leading-[18px] font-medium tabular-nums ${BRACKET_TAG[bracket]}`}
            title={isManual ? t("card.manualBracket") : t("bracket.target")}
          >
            B{bracket}
            {isManual ? " ⚙" : ""}
          </span>
        </div>
        <p className="mt-0.5 truncate text-sm text-[var(--text-secondary)]">
          {/* CR 903.3: a format without a commander says its name instead. */}
          {getFormatConfig(deck.format).hasCommander
            ? (deck.commander?.name ?? t("card.noCommander"))
            : t(`format.name.${deck.format}`)}
        </p>
      </div>

      <div
        data-testid="deck-status"
        className="mt-2 flex items-center gap-2 text-xs text-[var(--text-secondary)] tabular-nums"
      >
        {manaColors.length > 0 && (
          <span className="flex shrink-0 items-center gap-0.5">
            {manaColors.map((color) => (
              <Image
                key={`${deck.id}-${color}`}
                src={manaSymbolSvgUrl(color)}
                alt={tBuilder("manaSymbolAlt", {
                  color: tBuilder(`manaColors.${color}`),
                })}
                width={14}
                height={14}
                unoptimized
                className="h-3.5 w-3.5"
              />
            ))}
          </span>
        )}
        <span className="truncate">{t("card.cardCount", { counter })}</span>
        <span className="ml-auto shrink-0">
          {format.dateTime(new Date(deck.updatedAt), {
            day: "numeric",
            month: "short",
          })}
        </span>
      </div>

      <DeckCardActions
        deck={deck}
        placement="card"
        onDelete={onDelete}
        onDuplicate={onDuplicate}
        isDeleting={deletingId === deck.id}
        isDuplicating={duplicatingId === deck.id}
      />
    </div>
  );
}
