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
import { useId } from "react";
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

/** The source of the categories, then one section per group, or the empty message. */
export function GameChangerGroups({
  groups,
  onClickZoom,
  source: { announcedOn, url },
}: GameChangerGroupsProps) {
  const t = useTranslations("rules.categories");
  const format = useFormatter();

  return (
    <div className="flex flex-col gap-6 min-w-0">
      <div>
        <h2 className="text-xl font-bold">{t("title")}</h2>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t("intro")}
        </p>
        <OutboundLink href={url} className="text-sm underline">
          {t("source", { date: announcementDayText(format, announcedOn) })}
        </OutboundLink>
      </div>
      {groups.length === 0 ? (
        <ReferenceCardGrid
          list="game-changers"
          cards={[]}
          onClickZoom={onClickZoom}
        />
      ) : (
        groups.map((group) => (
          <GroupSection
            key={group.id}
            group={group}
            onClickZoom={onClickZoom}
          />
        ))
      )}
    </div>
  );
}

function GroupSection({
  group: { id, cards },
  onClickZoom,
}: Readonly<{
  group: GameChangerGroup<ScryfallCard>;
  onClickZoom: (card: ScryfallCard) => void;
}>) {
  const t = useTranslations("rules.categories");
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-3">
      <h2
        id={headingId}
        className="text-lg font-semibold break-words border-b border-[var(--border)] pb-1"
      >
        {t(id, { count: cards.length })}
      </h2>
      <ReferenceCardGrid
        list="game-changers"
        cards={cards}
        onClickZoom={onClickZoom}
      />
    </section>
  );
}
