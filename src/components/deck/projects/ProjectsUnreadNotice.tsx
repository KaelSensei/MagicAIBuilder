"use client";
/**
 * Why the projects are not shown, and the way to ask again.
 *
 * Deck building context (ui), for the list and for one project.
 *
 * @module components/deck/projects/ProjectsUnreadNotice
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import type { ProjectRefusal } from "@/lib/deck/projects/project-requests";

interface ProjectsUnreadNoticeProps {
  readonly why: ProjectRefusal["why"];
  readonly onRetry: () => void;
}

export function ProjectsUnreadNotice({
  why,
  onRetry,
}: ProjectsUnreadNoticeProps) {
  const t = useTranslations("projects");
  if (why === "notReady") return <p>{t("refused.notReady")}</p>;
  if (why === "notFound") return <p>{t("gone")}</p>;
  const sentence = why === "signedOut" || why === "tooMany" ? why : "failed";
  return (
    <div className="space-y-3">
      <ErrorLine className="text-sm">{t(`unread.${sentence}`)}</ErrorLine>
      <Button variant="secondary" onClick={onRetry}>
        {t("retry")}
      </Button>
    </div>
  );
}
