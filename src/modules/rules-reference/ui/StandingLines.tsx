/**
 * Where a list of cards stands, one line per fact: its banned cards, its Game Changers when they
 * are known, and what each announcement did to it (I-48 slice 4).
 *
 * Rules reference context, `ui/`. Presentational, for a pasted list and for a saved deck alike.
 *
 * @module rules-reference/ui/StandingLines
 */
import { useFormatter, useTranslations } from "next-intl";
import type { CommanderListStanding } from "@/modules/rules-reference/domain/commander-list-standing";
import type { ReviewStanding } from "@/modules/rules-reference/domain/decks-to-review";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";

/** The facts to write out. */
export interface StandingLinesProps {
  readonly standing: ReviewStanding &
    Partial<Pick<CommanderListStanding, "gameChangers">>;
}

/** One paragraph per fact; nothing for a list no fact concerns. */
export function StandingLines({
  standing: { banned, bannedAsCompanion, gameChangers = [], changes },
}: StandingLinesProps) {
  const t = useTranslations("rules.changes");
  const format = useFormatter();
  // Card names hold commas, so a comma cannot separate them.
  const names = (cards: readonly string[]) => cards.join(" · ");

  return (
    <>
      {banned.length > 0 && (
        <p className="text-[var(--tone-danger)]">
          {t("check.banned", { names: names(banned) })}
        </p>
      )}
      {bannedAsCompanion.length > 0 && (
        <p className="text-[var(--tone-danger)]">
          {t("check.bannedAsCompanion", { names: names(bannedAsCompanion) })}
        </p>
      )}
      {gameChangers.length > 0 && (
        <p>
          {t("check.gameChangers", {
            count: gameChangers.length,
            names: names(gameChangers),
          })}
        </p>
      )}
      {changes.flatMap(({ date, changes: lists }) =>
        lists.flatMap(({ list, added, removed }) =>
          (
            [
              ["added", added],
              ["removed", removed],
            ] as const
          ).map(([direction, cards]) =>
            cards.length === 0 ? null : (
              <p key={`${date}-${list}-${direction}`}>
                {t("check.change", {
                  date: announcementDayText(format, date),
                  label: t(`${list}.${direction}`, { count: cards.length }),
                  names: names(cards),
                })}
              </p>
            )
          )
        )
      )}
    </>
  );
}
