"use client";
/**
 * The page of one deck project: its count, then each slot with what it holds (I-113 slice 2).
 *
 * Deck building context, page UI. A finished project shows its count like any other.
 *
 * @module components/deck/projects/ProjectPageClient
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { useProject } from "@/hooks/useDeckProjects";
import { ProjectActions } from "./ProjectActions";
import { ProjectPageFrame } from "./ProjectPageFrame";
import { ProjectsUnreadNotice } from "./ProjectsUnreadNotice";
import { SlotCard } from "./SlotCard";

interface ProjectPageClientProps {
  readonly id: string;
}

export function ProjectPageClient({ id }: ProjectPageClientProps) {
  const t = useTranslations("projects");
  const { project, unread, retry, decide, rename } = useProject(id);
  const [said, setSaid] = useState("");
  const back = { href: "/projects", label: t("backToList") };

  if (!project) {
    return (
      <ProjectPageFrame back={back} title={t("title")}>
        {unread ? (
          <ProjectsUnreadNotice why={unread} onRetry={retry} />
        ) : (
          <output className="block">{t("loadingOne")}</output>
        )}
      </ProjectPageFrame>
    );
  }
  return (
    <ProjectPageFrame
      back={back}
      title={project.name}
      lead={
        <>
          <p>{t(`template.${project.template}`)}</p>
          <p className="text-base text-[var(--text-primary)]">
            {t("progress", { ...project.progress })}
          </p>
          <ProjectActions project={project} onRename={rename} />
        </>
      }
    >
      <output className="sr-only">{said}</output>
      <ul
        aria-label={t("slots")}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {project.slots.map((slot) => (
          <SlotCard
            key={slot.key}
            slot={slot}
            onDecide={decide}
            onSay={setSaid}
          />
        ))}
      </ul>
    </ProjectPageFrame>
  );
}
