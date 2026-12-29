"use client";
/**
 * What the player does with the project of the page: its checklist, and its new name or its deletion,
 * each through its own question.
 *
 * Deck building context (ui). The question before a deletion says that no deck changes.
 *
 * @module components/deck/projects/ProjectActions
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import { useRouter } from "@/i18n/navigation";
import {
  deleteProject,
  type ProjectRefusal,
} from "@/lib/deck/projects/project-requests";
import type { ProjectView } from "@/lib/deck/projects/project-view";
import { ChecklistButton } from "./ChecklistButton";
import { ProjectNameField } from "./ProjectNameField";
import { useRefusalWords } from "./use-project-words";

interface ProjectActionsProps {
  readonly project: ProjectView;
  /** @returns why the name was refused, or null once the page shows it */
  readonly onRename: (name: string) => Promise<ProjectRefusal | null>;
}

function RenameButton({ project, onRename }: ProjectActionsProps) {
  const t = useTranslations("projects");
  const refusalWords = useRefusalWords();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState(project.name);
  const { busy, failure, confirm, reset } = useConfirmedAction(
    () => onRename(name),
    () => setIsOpen(false)
  );
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          setName(project.name);
          reset();
          setIsOpen(true);
        }}
      >
        {t("rename")}
      </Button>
      <ConfirmDialog
        open={isOpen}
        title={t("rename")}
        tone="primary"
        confirmLabel={t(busy ? "form.saving" : "rename")}
        busy={busy}
        confirmDisabled={name.trim() === ""}
        failure={failure && <ErrorLine>{refusalWords(failure)}</ErrorLine>}
        onConfirm={() => void confirm()}
        onClose={() => setIsOpen(false)}
      >
        <ProjectNameField value={name} onChange={setName} />
      </ConfirmDialog>
    </>
  );
}

function DeleteButton({ id }: Pick<ProjectView, "id">) {
  const t = useTranslations("projects");
  const refusalWords = useRefusalWords();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const { busy, failure, confirm, reset } = useConfirmedAction<ProjectRefusal>(
    async () => {
      const outcome = await deleteProject(id);
      if (outcome.kind === "refused") return outcome.refusal;
      router.push("/projects");
      return null;
    },
    () => setIsOpen(false)
  );
  return (
    <>
      <Button
        variant="secondary"
        onClick={() => {
          reset();
          setIsOpen(true);
        }}
      >
        {t("delete")}
      </Button>
      <ConfirmDialog
        open={isOpen}
        title={t("delete")}
        confirmLabel={t(busy ? "deleting" : "deleteConfirm")}
        busy={busy}
        failure={failure && <ErrorLine>{refusalWords(failure)}</ErrorLine>}
        onConfirm={() => void confirm()}
        onClose={() => setIsOpen(false)}
      >
        <p>{t("deleteExplained")}</p>
      </ConfirmDialog>
    </>
  );
}

export function ProjectActions(props: ProjectActionsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <ChecklistButton project={props.project} />
      <RenameButton {...props} />
      <DeleteButton id={props.project.id} />
    </div>
  );
}
