/**
 * One Wizards announcement for Commander, on its own dated page (I-48 requirement 5.1).
 *
 * A day with no announcement, or text that is no day, is not found. Signed-out visitors can read
 * it, as everything under `/rules` (`src/lib/auth/public-paths.ts`, I-48 5.3). Like the list page
 * it is kept out of search engines' index until its French text has been reviewed (I-48 5.6), so
 * the sitemap does not list it. Metadata comes from the `rules.announcement` entry of the
 * `metadata` catalogue.
 */
import type { Metadata } from "next";
import { createFormatter } from "next-intl";
import { notFound } from "next/navigation";
import { Header } from "@/components/layout/Header";
import { metadataTranslations, sitePagePreview } from "@/lib/seo/page-metadata";
import { servedLocaleFor } from "@/lib/seo/alternates";
import {
  commanderAnnouncementOn,
  type CommanderAnnouncement,
} from "@/modules/format-rules";
import { CommanderAnnouncementView } from "@/modules/rules-reference/ui/CommanderAnnouncementView";
import { announcementDayText } from "@/modules/rules-reference/ui/announcement-day-text";

/** The route's segments, as Next.js supplies them. */
interface AnnouncementPageProps {
  readonly params: Promise<{ readonly locale: string; readonly date: string }>;
}

/** The announcement the address names; not found when there is none. */
async function announcementOf(
  params: AnnouncementPageProps["params"]
): Promise<{
  readonly locale: string;
  readonly announcement: CommanderAnnouncement;
}> {
  const { locale, date } = await params;
  const announcement = commanderAnnouncementOn(date);
  if (announcement === null) notFound();
  return { locale, announcement };
}

/** Title, description and link preview naming the announcement's day, never indexed (I-48 5.6). */
export async function generateMetadata({
  params,
}: AnnouncementPageProps): Promise<Metadata> {
  const { locale, announcement } = await announcementOf(params);
  const t = await metadataTranslations(locale, "rules.announcement");
  const day = announcementDayText(
    createFormatter({ locale: servedLocaleFor(locale) }),
    announcement.date
  );

  const text = {
    title: t("title", { day }),
    description: t("description", { day }),
  };

  return {
    ...text,
    ...(await sitePagePreview(
      locale,
      `/rules/changes/${announcement.date}`,
      text
    )),
    robots: { index: false },
  };
}

export default async function CommanderAnnouncementPage({
  params,
}: AnnouncementPageProps) {
  const { announcement } = await announcementOf(params);

  return (
    <div className="flex flex-col min-h-screen bg-[var(--background)] text-[var(--text-primary)]">
      <Header />
      <CommanderAnnouncementView announcement={announcement} />
    </div>
  );
}
