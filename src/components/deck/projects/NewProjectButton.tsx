"use client";
/**
 * "New project": a set of slots and a name, then the new project's page.
 *
 * Deck building context (ui).
 *
 * @module components/deck/projects/NewProjectButton
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { fieldShellClassName } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import { useRouter } from "@/i18n/navigation";
import {
  PROJECT_TEMPLATES,
  type ProjectTemplate,
} from "@/lib/deck/project-templates";
import { MAX_PROJECTS } from "@/lib/deck/projects/deck-project";
import {
  createProject,
  type ProjectRefusal,
} from "@/lib/deck/projects/project-requests";
import { PROJECT_FIELD_LABEL, ProjectNameField } from "./ProjectNameField";
import { useRefusalWords } from "./use-project-words";

interface NewProjectButtonProps {
  /** Reads the list again: a creation without an answer may have been stored. */
  readonly onUnsure: () => void;
}

function TemplateField({
  value,
  onChange,
}: {
  readonly value: ProjectTemplate;
  readonly onChange: (template: ProjectTemplate) => void;
}) {
  const t = useTranslations("projects.template");
  const id = useId();
  return (
    <div className="space-y-1">
      <label htmlFor={id} className={PROJECT_FIELD_LABEL}>
        {t("label")}
      </label>
      <select
        id={id}
        value={value}
        onChange={({ target }) => {
          const chosen = PROJECT_TEMPLATES.find((one) => one === target.value);
          if (chosen) onChange(chosen);
        }}
        className={cn(
          fieldShellClassName,
          TOUCH_MIN_HEIGHT,
          "w-full min-w-0 px-3 py-2"
        )}
      >
        {PROJECT_TEMPLATES.map((template) => (
          <option key={template} value={template}>
            {t(template)}
          </option>
        ))}
      </select>
    </div>
  );
}

export function NewProjectButton({ onUnsure }: NewProjectButtonProps) {
  const t = useTranslations("projects");
  const refusalWords = useRefusalWords();
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [name, setName] = useState("");
  const [template, setTemplate] = useState<ProjectTemplate>("identities32");
  const { busy, failure, confirm, reset } = useConfirmedAction<ProjectRefusal>(
    async () => {
      const outcome = await createProject({ name, template });
      if (outcome.kind === "refused") {
        if (outcome.refusal.why === "failed") onUnsure();
        return outcome.refusal;
      }
      router.push(`/projects/${outcome.value}`);
      return null;
    },
    () => setIsOpen(false)
  );

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>
        <Plus className="size-4" aria-hidden="true" />
        {t("new")}
      </Button>
      <ConfirmDialog
        open={isOpen}
        title={t("new")}
        tone="primary"
        confirmLabel={t(busy ? "form.creating" : "form.create")}
        busy={busy}
        confirmDisabled={name.trim() === ""}
        failure={failure && <ErrorLine>{refusalWords(failure)}</ErrorLine>}
        onConfirm={() => void confirm()}
        onClose={() => {
          reset();
          setIsOpen(false);
        }}
      >
        <TemplateField value={template} onChange={setTemplate} />
        <ProjectNameField value={name} onChange={setName} />
        <p>{t("form.max", { max: MAX_PROJECTS })}</p>
      </ConfirmDialog>
    </>
  );
}
