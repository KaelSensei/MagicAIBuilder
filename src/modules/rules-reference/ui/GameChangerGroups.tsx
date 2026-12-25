"use client";
/**
 * The Game Changers tab's cards, grouped under the categories Wizards gave them (#2127), the way
 * Moxfield's Game Changers page shows them: the dated source of the categories, then one section
 * per category with its heading, its count and its card tiles.
 *
 * Rules reference context, `ui/`. Presentational: the page groups the cards it keeps after the
 * search (`groupGameChangers`) and decides what the zoom does.
 *
 * @module rules-reference/ui/GameChangerGroups
 */
import { type ReactNode, useId } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import type {
  GameChangerCatalogue,
  GameChangerGroup,
} from "@/modules/rules-reference/domain/game-changer-groups";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";
import { ReferenceCardGrid } from "@/modules/rules-reference/ui/ReferenceCardGrid";
import type { ScryfallCard } from "@/lib/scryfall/types";

/** The groups to show and the zoom callback. */
export interface GameChangerGroupsProps {
  /** The non-empty groups, in display order; `[]` shows the "no cards" message. */
  readonly groups: readonly GameChangerGroup<ScryfallCard>[];
  /** Called with the card whose tile the visitor clicked. */
  readonly onClickZoom: (card: ScryfallCard) => void;
  /** The announcement the categories come from, named and linked above the groups. */
  readonly source: GameChangerCatalogue["source"];
}

/**
 * The category's name in the margin and its cards beside it, from `lg` up; the
 * name stays in view while its cards scroll past.
 */
const GROUP_GRID_CLASS =
  "grid gap-x-8 gap-y-4 border-t border-[var(--line)] pt-6 first:border-t-0 first:pt-0 lg:grid-cols-[13rem_minmax(0,1fr)]";

/**
 * The first group's tiles on screen as the page opens: the first row on a wide
 * screen, two rows and one tile on a phone.
 */
const TILES_ON_OPENING = 5;

/** The count beside a category's name, quieter than the name. */
const COUNT_TAG = {
  n: (chunks: ReactNode) => (
    <span className="font-normal text-[var(--text-secondary)] tabular-nums">
      {chunks}
    </span>
  ),
};

/** The source of the categories, then one section per group, or the empty message. */
export function GameChangerGroups({
  groups,
  onClickZoom,
  source: { announcedOn, url },
}: GameChangerGroupsProps) {
  const t = useTranslations("rules.categories");
  const format = useFormatter();

  return (
    <div className="flex min-w-0 flex-col gap-14">
      <div className={GROUP_GRID_CLASS}>
        <h2 className="text-[0.9375rem] font-medium">{t("title")}</h2>
        <p className="max-w-[64ch] text-[0.9375rem] leading-6 text-[var(--text-secondary)]">
          {t("intro")}{" "}
          <OutboundLink
            href={url}
            className="text-[var(--text-primary)] underline decoration-[var(--border)] underline-offset-4"
          >
            {t("source", { date: announcementDayText(format, announcedOn) })}
          </OutboundLink>
        </p>
      </div>
      {groups.length === 0 ? (
        <ReferenceCardGrid cards={[]} onClickZoom={onClickZoom} />
      ) : (
        groups.map((group, index) => (
          <GroupSection
            key={group.id}
            group={group}
            onClickZoom={onClickZoom}
            loadFirst={index === 0 ? TILES_ON_OPENING : 0}
          />
        ))
      )}
    </div>
  );
}

function GroupSection({
  group: { id, cards },
  onClickZoom,
  loadFirst,
}: Readonly<{
  group: GameChangerGroup<ScryfallCard>;
  onClickZoom: (card: ScryfallCard) => void;
  loadFirst: number;
}>) {
  const t = useTranslations("rules.categories");
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className={GROUP_GRID_CLASS}>
      <h2
        id={headingId}
        className="text-2xl leading-8 font-medium tracking-tight break-words lg:sticky lg:top-6 lg:self-start"
      >
        {t.rich(id, {
          count: cards.length,
          ...COUNT_TAG,
        })}
      </h2>
      <ReferenceCardGrid
        cards={cards}
        onClickZoom={onClickZoom}
        loadFirst={loadFirst}
      />
    </section>
  );
}
