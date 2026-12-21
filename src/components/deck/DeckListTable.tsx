"use client";
/**
 * The list view of My Decks (`/decks`): one table row per deck, with its name
 * and commander, colours, bracket tag, card count against its format's size,
 * last update, and Duplicate and Delete.
 *
 * Deck building (ui). The bracket tag reads as on the grid card
 * (`HomeDeckCard`): the target, titled "Target" (I-77 11.2), or a bracket set
 * by hand, with a ⚙ and its own title (1.6); never the estimate.
 *
 * @module deck/DeckListTable
 */
import Image from "next/image";
import { Link } from "@/i18n/navigation";
import { useMemo } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { Clock } from "lucide-react";
import { deckSizeRuleInFormat } from "@/lib/deck/deck-size";
import { cn } from "@/components/ui/utils";
import { deckCardCount } from "@/lib/deck/store-factories";
import type { Deck } from "@/lib/deck/types";
import { DeckCardActions } from "./DeckCardActions";
import { DeckCardCount } from "./DeckCardCount";
import { getDeckPresentationManaColors } from "./HomeDeckCard";

type HomeDeckManaColor = "W" | "U" | "B" | "R" | "G" | "C";

function getDeckManaSymbolUrl(color: HomeDeckManaColor): string {
  return `https://svgs.scryfall.io/card-symbols/${color}.svg`;
}

const BRACKET_COLORS: Record<number, string> = {
  1: "text-green-400 bg-green-500/15 border-green-500/30",
  2: "text-blue-400 bg-blue-500/15 border-blue-500/30",
  3: "text-amber-400 bg-amber-500/15 border-amber-500/30",
  4: "text-red-400 bg-red-500/15 border-red-500/30",
  5: "text-fuchsia-400 bg-fuchsia-500/15 border-fuchsia-500/30",
};

/**
 * A figure's cell. Below `sm` the row is a stacked card (I-117 4.1), where
 * the hidden table head no longer names the figure, so the cell shows its
 * column heading, from `data-label`, before its value.
 */
const STACKED_CELL_CLASS =
  "flex items-center gap-2 sm:table-cell max-sm:before:content-[attr(data-label)] max-sm:before:text-xs max-sm:before:uppercase max-sm:before:tracking-wide max-sm:before:text-[var(--text-secondary)]";

export type DeckListTableProps = {
  readonly decks: readonly Deck[];
  readonly deletingId: string | null;
  readonly duplicatingId: string | null;
  readonly onDelete: (e: React.MouseEvent, id: string) => void;
  readonly onDuplicate: (e: React.MouseEvent, id: string) => void;
};

export function DeckListTable({
  decks,
  deletingId,
  duplicatingId,
  onDelete,
  onDuplicate,
}: DeckListTableProps) {
  const t = useTranslations("deck");

  return (
    <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
      <div className="overflow-x-auto">
        <table className="block w-full border-collapse text-left text-sm sm:table">
          <thead className="hidden bg-[var(--surface-hover)] sm:table-header-group text-xs uppercase tracking-wide text-[var(--text-secondary)]">
            <tr className="[&>th]:px-4 [&>th]:py-3">
              <th scope="col">{t("table.deck")}</th>
              <th scope="col">{t("table.colors")}</th>
              <th scope="col">{t("table.bracket")}</th>
              <th scope="col">{t("table.cards")}</th>
              <th scope="col">{t("table.updated")}</th>
              <th scope="col" className="text-right">
                {t("table.actions")}
              </th>
            </tr>
          </thead>
          <tbody className="block divide-y divide-[var(--border)] sm:table-row-group">
            {decks.map((deck) => (
              <DeckListRow
                key={deck.id}
                deck={deck}
                deletingId={deletingId}
                duplicatingId={duplicatingId}
                onDelete={onDelete}
                onDuplicate={onDuplicate}
              />
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function DeckListRow({
  deck,
  deletingId,
  duplicatingId,
  onDelete,
  onDuplicate,
}: {
  readonly deck: Deck;
  readonly deletingId: string | null;
  readonly duplicatingId: string | null;
  readonly onDelete: (e: React.MouseEvent, id: string) => void;
  readonly onDuplicate: (e: React.MouseEvent, id: string) => void;
}) {
  const bracket = deck.manualBracket ?? deck.targetBracket;
  const isManual = Boolean(deck.manualBracket);
  const manaColors = useMemo(() => getDeckPresentationManaColors(deck), [deck]);
  const t = useTranslations("deck");
  const tBuilder = useTranslations("builder");
  const format = useFormatter();

  return (
    <tr className="group grid grid-cols-2 gap-x-4 gap-y-2 p-4 sm:table-row sm:p-0 sm:[&>td]:px-4 sm:[&>td]:py-3">
      <td className="col-span-2 sm:min-w-[280px]">
        <Link
          href={`/builder/${deck.id}`}
          className="block text-[var(--text-primary)] hover:text-[var(--accent-text)]"
        >
          <div className="font-medium">{deck.name}</div>
          <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
            {deck.commander
              ? t("card.commander", { name: deck.commander.name })
              : t("card.noCommander")}
          </div>
        </Link>
      </td>

      <td data-label={t("table.colors")} className={cn(STACKED_CELL_CLASS, "sm:min-w-[120px]")}>
        {manaColors.length > 0 ? (
          <div className="flex items-center gap-1">
            {manaColors.map((color) => (
              <Image
                key={`${deck.id}-${color}`}
                src={getDeckManaSymbolUrl(color)}
                alt={tBuilder("manaSymbolAlt", {
                  color: tBuilder(`manaColors.${color}`),
                })}
                width={16}
                height={16}
                unoptimized
                className="h-4 w-4"
              />
            ))}
          </div>
        ) : (
          <span className="text-xs text-[var(--text-secondary)]">—</span>
        )}
      </td>

      <td data-label={t("table.bracket")} className={cn(STACKED_CELL_CLASS, "sm:min-w-[90px]")}>
        <span
          className={`inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-bold ${BRACKET_COLORS[bracket]}`}
          title={isManual ? t("card.manualBracket") : t("bracket.target")}
        >
          B{bracket}
          {isManual ? " ⚙" : ""}
        </span>
      </td>

      <td data-label={t("table.cards")} className={cn(STACKED_CELL_CLASS, "sm:min-w-[90px]")}>
        <DeckCardCount
          cardCount={deckCardCount(deck)}
          rule={deckSizeRuleInFormat(deck)}
          separator=" / "
        />
      </td>

      <td
        data-label={t("table.updated")}
        className={cn(STACKED_CELL_CLASS, "text-[var(--text-secondary)] sm:min-w-[120px]")}
      >
        <div className="flex items-center gap-1.5">
          <Clock className="h-3.5 w-3.5" />
          <span>{format.dateTime(new Date(deck.updatedAt))}</span>
        </div>
      </td>

      <td className="col-span-2 sm:min-w-[120px] sm:text-right">
        <DeckCardActions
          deck={deck}
          placement="row"
          onDelete={onDelete}
          onDuplicate={onDuplicate}
          isDeleting={deletingId === deck.id}
          isDuplicating={duplicatingId === deck.id}
        />
      </td>
    </tr>
  );
}
