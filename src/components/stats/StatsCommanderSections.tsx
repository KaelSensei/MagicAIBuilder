"use client";
/**
 * The sections of the `/stats` page counted over Commander-family decks (I-60
 * requirements 2.2 and 3.2): colours, colour identities, commanders, cards
 * used most, shared cards and brackets. One year and all decks share them;
 * the caller labels the commanders, since only a year can mark one as new.
 *
 * @module components/stats/StatsCommanderSections
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import type {
  CardCount,
  DeckFigures,
  IdentityColor,
} from "@/lib/deck/player-stats";
import { StatsBracketsTable } from "./StatsBracketsTable";
import { StatsFigureTable, type FigureRow } from "./StatsFigureTable";

const PROJECTS_LINK = cn(
  "inline-flex min-h-6 items-center text-[var(--accent-text)] underline underline-offset-4",
  TOUCH_MIN_HEIGHT
);

/** What the Commander sections show. */
export interface StatsCommanderSectionsProps {
  readonly stats: DeckFigures;
  /** A row per commander or partner pair, labelled by the caller */
  readonly commanders: readonly FigureRow[];
  readonly deckNames: ReadonlyMap<string, string>;
}

/** The sections counted over Commander-family decks, each figure out of those decks. */
export function StatsCommanderSections({
  stats,
  commanders,
  deckNames,
}: StatsCommanderSectionsProps) {
  const t = useTranslations("stats");
  const colorName = (color: IdentityColor) => t(`colors.${color}`);
  const total = stats.commanderDeckIds.length;
  const table = { total, deckNames };
  return (
    <>
      <StatsFigureTable
        {...table}
        caption={t("colors.caption")}
        header={t("colors.header")}
        rows={stats.colors.map(({ color, deckIds }) => ({
          key: color,
          label: colorName(color),
          deckIds,
        }))}
      />
      <StatsFigureTable
        {...table}
        caption={t("identities.caption")}
        header={t("identities.header")}
        note={
          <Link href="/projects" className={PROJECTS_LINK}>
            {t("identities.projects")}
          </Link>
        }
        rows={stats.colorIdentities.map(({ identity, deckIds }) => ({
          key: identity.join("") || "colorless",
          label:
            identity.length > 0
              ? identity.map(colorName).join(", ")
              : t("colors.colorless"),
          deckIds,
        }))}
      />
      <StatsFigureTable
        {...table}
        caption={t("commanders.caption")}
        header={t("commanders.header")}
        rows={commanders}
      />
      <StatsFigureTable
        {...table}
        caption={t("cardsUsedMost.caption")}
        header={t("cardsUsedMost.header")}
        note={t("cardsUsedMost.note")}
        rows={stats.cardsUsedMost.map(cardRow)}
      />
      <StatsFigureTable
        {...table}
        caption={t("shared.caption")}
        header={t("shared.header")}
        note={t("shared.summary", { count: stats.sharedCards.count, total })}
        rows={stats.sharedCards.mostShared.map(cardRow)}
      />
      <StatsBracketsTable brackets={stats.brackets} {...table} />
    </>
  );
}

/** A card's row: its Oracle name and its decks. */
function cardRow({ name, deckIds }: CardCount): FigureRow {
  return { key: name, label: name, deckIds };
}
