"use client";
/**
 * The sections of the `/stats` page (I-60 requirement 2.2): the Commander
 * sections (`StatsCommanderSections`, 3.2), then decks per format over every
 * deck counted. One year also shows its new commanders and the decks added
 * and changed in it; all decks do not, because those figures belong to a year
 * (3.1). A section with no denominator is left out rather than shown empty
 * (1.2).
 *
 * @module components/stats/PlayerStatsSections
 */
import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { ButtonLink } from "@/components/ui/ButtonLink";
import type {
  AllDecksStats,
  FormatCount,
  PlayerStats,
} from "@/lib/deck/player-stats";
import type {
  PlayerStatsReport,
  YearStatsReport,
} from "@/lib/deck/player-stats-report";
import { StatsCommanderSections } from "./StatsCommanderSections";
import { StatsFigureTable, type FigureRow } from "./StatsFigureTable";

/** What the sections show. */
export interface PlayerStatsSectionsProps {
  readonly report: PlayerStatsReport;
}

const NOTE = "text-sm text-[var(--text-secondary)]";

/** Every section of a report: one year's, or those of all decks. */
export function PlayerStatsSections({ report }: PlayerStatsSectionsProps) {
  const deckNames = useMemo(
    () => new Map(report.decks.map((deck) => [deck.id, deck.name])),
    [report.decks]
  );
  return report.year === null ? (
    <AllDecksSections stats={report.stats} deckNames={deckNames} />
  ) : (
    <YearSections report={report} deckNames={deckNames} />
  );
}

/** The player has no deck at all, whatever the year on screen. */
function NoDeckToCount() {
  const t = useTranslations();
  return (
    <EmptyState
      action={
        <ButtonLink href="/decks" variant="secondary">
          {t("help.myDecks")}
        </ButtonLink>
      }
      help="getting-started"
    >
      {t("stats.allDecks.empty")}
    </EmptyState>
  );
}

/** Deck names by id, which label every deck link. */
type DeckNames = ReadonlyMap<string, string>;

/** What one year's sections show. */
interface YearSectionsProps {
  readonly report: YearStatsReport;
  readonly deckNames: DeckNames;
}

/** One year's sections, with the commanders new and the decks added and changed in it. */
function YearSections({ report, deckNames }: YearSectionsProps) {
  const t = useTranslations("stats");
  const { stats, year } = report;
  if (report.decks.length === 0) return <NoDeckToCount />;
  if (stats.activeDeckIds.length === 0) {
    return <p className={NOTE}>{t("empty", { year })}</p>;
  }
  return (
    <div className="flex flex-col gap-10">
      {stats.commanderDeckIds.length > 0 ? (
        <StatsCommanderSections
          stats={stats}
          commanders={stats.commanders.map(({ names, deckIds, isNew }) => ({
            key: names.join("\n"),
            label: <CommanderLabel names={names} isNew={isNew} />,
            deckIds,
          }))}
          deckNames={deckNames}
        />
      ) : (
        <p className={NOTE}>{t("noCommanderDecks", { year })}</p>
      )}
      <ActivitySection
        stats={stats}
        deckCount={report.decks.length}
        deckNames={deckNames}
      />
      <FormatsSection
        caption={t("formats.caption")}
        formats={stats.formats}
        total={stats.activeDeckIds.length}
        deckNames={deckNames}
      />
    </div>
  );
}

/** What the sections of all decks show. */
interface AllDecksSectionsProps {
  readonly stats: AllDecksStats;
  readonly deckNames: DeckNames;
}

/** The sections of all decks: no figure that belongs to a year (requirement 3.1). */
function AllDecksSections({ stats, deckNames }: AllDecksSectionsProps) {
  const t = useTranslations("stats");
  if (stats.countedDeckIds.length === 0) return <NoDeckToCount />;
  return (
    <div className="flex flex-col gap-10">
      {stats.commanderDeckIds.length > 0 ? (
        <StatsCommanderSections
          stats={stats}
          commanders={stats.commanders.map(({ names, deckIds }) => ({
            key: names.join("\n"),
            label: names.join(" + "),
            deckIds,
          }))}
          deckNames={deckNames}
        />
      ) : (
        <p className={NOTE}>{t("allDecks.noCommanderDecks")}</p>
      )}
      <FormatsSection
        caption={t("allDecks.formatsCaption")}
        formats={stats.formats}
        total={stats.countedDeckIds.length}
        deckNames={deckNames}
      />
    </div>
  );
}

/** What the activity section shows. */
interface ActivitySectionProps {
  readonly stats: PlayerStats;
  /** Every deck the player has: the denominator of added and changed */
  readonly deckCount: number;
  readonly deckNames: DeckNames;
}

/** Decks added and changed in the year, over every format. */
function ActivitySection({
  stats,
  deckCount,
  deckNames,
}: ActivitySectionProps) {
  const t = useTranslations("stats");
  const activity: readonly FigureRow[] = [
    { key: "added", label: t("activity.added"), deckIds: stats.addedDeckIds },
    {
      key: "changed",
      label: t("activity.changed"),
      deckIds: stats.changedDeckIds,
      atLeast: true,
    },
  ];
  return (
    <StatsFigureTable
      caption={t("activity.caption")}
      header={t("activity.header")}
      note={t("activity.note")}
      rows={activity}
      total={deckCount}
      deckNames={deckNames}
    />
  );
}

/** What the formats section shows. */
interface FormatsSectionProps {
  readonly caption: string;
  readonly formats: readonly FormatCount[];
  /** The decks counted, whatever their format */
  readonly total: number;
  readonly deckNames: DeckNames;
}

/** The counted decks per format. */
function FormatsSection({
  caption,
  formats,
  total,
  deckNames,
}: FormatsSectionProps) {
  const t = useTranslations("stats");
  const formatName = useTranslations("deck.format.name");
  return (
    <StatsFigureTable
      caption={caption}
      header={t("formats.header")}
      rows={formats.map(({ format, deckIds }) => ({
        key: format,
        label: formatName(format),
        deckIds,
      }))}
      total={total}
      deckNames={deckNames}
    />
  );
}

/** What a commander's label shows. */
interface CommanderLabelProps {
  readonly names: readonly string[];
  readonly isNew: boolean;
}

/** A commander or partner pair, marked when no earlier deck was led by it. */
function CommanderLabel({ names, isNew }: CommanderLabelProps) {
  const t = useTranslations("stats");
  return (
    <span className="flex flex-wrap items-center gap-2">
      <span>{names.join(" + ")}</span>
      {isNew && (
        <span className="rounded border border-[var(--accent)] px-1.5 text-xs text-[var(--accent-text)]">
          {t("commanders.new")}
        </span>
      )}
    </span>
  );
}
