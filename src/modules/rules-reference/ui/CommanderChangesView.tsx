/**
 * What each Wizards announcement changed for Commander decks: the banned list, the cards banned as
 * a companion and the Game Changers, newest first (I-48 slice 3).
 *
 * Rules reference context, `ui/`. Presentational, with no browser state: the history comes from the
 * format-rules context. It does not cover changes to the bracket definitions, and says so.
 *
 * @module rules-reference/ui/CommanderChangesView
 */
import type { ReactNode } from "react";
import { useFormatter, useTranslations } from "next-intl";
import { OutboundLink } from "@/components/ui/OutboundLink";
import { Link } from "@/i18n/navigation";
import { CommanderListCheck } from "@/modules/rules-reference/ui/CommanderListCheck";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";
import {
  COMMANDER_ANNOUNCEMENTS,
  commanderRulesOn,
  currentCommanderRules,
  type CommanderAnnouncement,
} from "@/modules/format-rules";

/** What the page adds for this visitor. */
export interface CommanderChangesViewProps {
  /** The signed-in player's own decks, shown above the history. */
  readonly yourDecks?: ReactNode;
}

/** The page's content under `/rules/changes`. */
export function CommanderChangesView({ yourDecks }: CommanderChangesViewProps) {
  const t = useTranslations("rules.changes");

  return (
    <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">{t("title")}</h1>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">
          {t("subtitle")}
        </p>
        <Link
          href="/rules/game-changers"
          className="mt-2 inline-block text-sm underline"
        >
          {t("currentLists")}
        </Link>
      </div>
      {yourDecks}
      <CommanderListCheck
        rules={currentCommanderRules()}
        announcements={COMMANDER_ANNOUNCEMENTS}
      />
      {COMMANDER_ANNOUNCEMENTS.toReversed().map((announcement) => (
        <AnnouncementSection
          key={announcement.date}
          announcement={announcement}
        />
      ))}
    </main>
  );
}

function AnnouncementSection({
  announcement: { date, url, changes },
}: {
  readonly announcement: CommanderAnnouncement;
}) {
  const t = useTranslations("rules.changes");
  const format = useFormatter();
  const rules = commanderRulesOn(date);
  const headingId = `changes-${date}`;

  return (
    <section
      aria-labelledby={headingId}
      className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 flex flex-col gap-3"
    >
      <h2 id={headingId} className="text-lg font-semibold">
        {announcementDayText(format, date)}
      </h2>
      {changes.map(({ list, added, removed }) => (
        <div key={list} className="flex flex-col gap-3">
          <CardNames
            label={t(`${list}.added`, { count: added.length })}
            names={added}
          />
          <CardNames
            label={t(`${list}.removed`, { count: removed.length })}
            names={removed}
          />
        </div>
      ))}
      {rules !== null && (
        <p className="text-sm text-[var(--text-secondary)]">
          {t("totals", {
            gameChangers: rules.gameChangers.length,
            banned: rules.banned.length,
          })}
        </p>
      )}
      <OutboundLink href={url} className="text-sm underline w-fit">
        {t("source")}
      </OutboundLink>
    </section>
  );
}

/** One labelled list of card names; nothing when the announcement named none. */
function CardNames({
  label,
  names,
}: {
  readonly label: string;
  readonly names: readonly string[];
}) {
  if (names.length === 0) return null;

  return (
    <div>
      <h3 className="text-sm font-medium">{label}</h3>
      <ul
        aria-label={label}
        className="mt-1 flex flex-wrap gap-1.5 text-sm text-[var(--text-secondary)]"
      >
        {names.map((name) => (
          <li
            key={name}
            className="rounded border border-[var(--border)] px-2 py-0.5"
          >
            {name}
          </li>
        ))}
      </ul>
    </div>
  );
}
