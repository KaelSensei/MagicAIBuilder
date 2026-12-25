/**
 * The page of one Wizards announcement for Commander (`/rules/changes/[date]`, I-48 requirement
 * 5.1): its day, the cards it moved between the lists, and the link to Wizards' article.
 *
 * Rules reference context, `ui/`. Presentational: the route looks the announcement up. Changes to
 * the bracket definitions are not shown, as no history of them is stored.
 *
 * @module rules-reference/ui/CommanderAnnouncementView
 */
import { useFormatter, useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import type { CommanderAnnouncement } from "@/modules/format-rules";
import { AnnouncementChanges } from "@/modules/rules-reference/ui/AnnouncementChanges";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";

/** The announcement the page shows. */
export interface CommanderAnnouncementViewProps {
  readonly announcement: CommanderAnnouncement;
}

/** The page's content under `/rules/changes/[date]`. */
export function CommanderAnnouncementView({
  announcement,
}: CommanderAnnouncementViewProps) {
  const t = useTranslations("rules.changes");
  const format = useFormatter();

  return (
    <main
      id="main-content"
      className="flex-1 w-full max-w-7xl mx-auto px-4 pt-10 pb-20 sm:px-8 flex flex-col gap-4"
    >
      <Link
        href="/rules/changes"
        className="flex items-center [@media(pointer:coarse)]:min-h-11 text-sm underline w-fit"
      >
        {t("everyAnnouncement")}
      </Link>
      <h1 className="text-[28px] leading-9 font-semibold tracking-tight text-[var(--text-primary)]">
        {announcementDayText(format, announcement.date)}
      </h1>
      <div className="max-w-3xl border-t border-[var(--line)] pt-6 flex flex-col gap-3">
        <AnnouncementChanges announcement={announcement} />
      </div>
    </main>
  );
}
