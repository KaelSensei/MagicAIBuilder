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
    <main className="flex-1 w-full max-w-3xl mx-auto px-4 py-8 flex flex-col gap-4">
      <Link href="/rules/changes" className="text-sm underline w-fit">
        {t("everyAnnouncement")}
      </Link>
      <h1 className="text-2xl font-bold">
        {announcementDayText(format, announcement.date)}
      </h1>
      <AnnouncementChanges announcement={announcement} />
    </main>
  );
}
