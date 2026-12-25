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
import { Link } from "@/i18n/navigation";
import { AnnouncementChanges } from "@/modules/rules-reference/ui/AnnouncementChanges";
import { CommanderListCheck } from "@/modules/rules-reference/ui/CommanderListCheck";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";
import { RulesPageTabs } from "@/modules/rules-reference/ui/RulesPageTabs";
import {
  COMMANDER_ANNOUNCEMENTS,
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
  const tRules = useTranslations("rules");
  const t = useTranslations("rules.changes");

  // Every section opens on its own hairline; the first one after the tabs
  // leaves it out, as the tabs already end on one. Its own decks stream in
  // first when signed in, the list check otherwise, so the rule picks it by place.
  return (
    <main
      id="main-content"
      className="flex-1 w-full max-w-7xl mx-auto px-4 pt-10 pb-20 sm:px-8 flex flex-col gap-8 [&>*:nth-child(3)]:border-t-0 [&>*:nth-child(3)]:pt-0"
    >
      <div>
        <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
          {t("title")}
        </h1>
        <p className="mt-2 max-w-[64ch] text-[0.9375rem] leading-6 text-[var(--text-secondary)]">
          {t("subtitle")}
        </p>
      </div>
      <RulesPageTabs
        current="changes"
        labels={{
          gameChangers: tRules("title"),
          comprehensive: tRules("comprehensive.tabLabel"),
          changes: tRules("changes.tabLabel"),
        }}
      />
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
  announcement,
}: {
  readonly announcement: CommanderAnnouncement;
}) {
  const format = useFormatter();
  const headingId = `changes-${announcement.date}`;

  return (
    <section
      aria-labelledby={headingId}
      className="max-w-3xl border-t border-[var(--line)] pt-6 flex flex-col gap-3"
    >
      <h2 id={headingId} className="text-lg font-semibold">
        <Link
          href={`/rules/changes/${announcement.date}`}
          className="inline-flex items-center [@media(pointer:coarse)]:min-h-11 hover:underline"
        >
          {announcementDayText(format, announcement.date)}
        </Link>
      </h2>
      <AnnouncementChanges announcement={announcement} />
    </section>
  );
}
