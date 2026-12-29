"use client";
/**
 * The page of the player's deck projects, which nobody else sees (I-113 slice 2).
 *
 * Deck building context, page UI. Each project is shown by its count alone: no streak, no rank and
 * no message for a finished one.
 *
 * @module components/deck/projects/ProjectsPageClient
 */
import { useTranslations } from "next-intl";
import { EmptyState } from "@/components/help/EmptyState";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useProjectList } from "@/hooks/useDeckProjects";
import { Link } from "@/i18n/navigation";
import type { ProjectSummary } from "@/lib/deck/projects/project-view";
import { NewProjectButton } from "./NewProjectButton";
import { ProjectPageFrame } from "./ProjectPageFrame";
import { ProjectsUnreadNotice } from "./ProjectsUnreadNotice";

function ProjectLine({ project }: { readonly project: ProjectSummary }) {
  const t = useTranslations("projects");
  const { id, name, progress, template } = project;
  return (
    <li className={cn(cardSurfaceClassName, "space-y-1 p-4")}>
      <Link
        href={`/projects/${id}`}
        className={cn(
          "inline-flex min-h-6 items-center text-base font-medium [overflow-wrap:anywhere] text-[var(--accent-text)] underline-offset-4 hover:underline",
          TOUCH_MIN_HEIGHT
        )}
      >
        {name}
      </Link>
      <p>{t(`template.${template}`)}</p>
      <p className="text-[var(--text-primary)]">
        {t("progress", { ...progress })}
      </p>
    </li>
  );
}

export function ProjectsPageClient() {
  const t = useTranslations("projects");
  const { projects, unread, retry } = useProjectList();

  const list = () => {
    if (!projects) {
      return unread ? (
        <ProjectsUnreadNotice why={unread} onRetry={retry} />
      ) : (
        <output className="block">{t("loading")}</output>
      );
    }
    if (projects.length === 0) return <EmptyState>{t("empty")}</EmptyState>;
    return (
      <ul className="space-y-3">
        {projects.map((project) => (
          <ProjectLine key={project.id} project={project} />
        ))}
      </ul>
    );
  };

  return (
    <ProjectPageFrame
      back={{ href: "/decks", label: t("backToDecks") }}
      title={t("title")}
      lead={
        <>
          <p className="max-w-prose">{t("intro")}</p>
          {projects && <NewProjectButton onUnsure={retry} />}
        </>
      }
    >
      {list()}
    </ProjectPageFrame>
  );
}
