"use client";
/**
 * The button of a project's checklist, and the lazy entry to its dialog (I-113 4.3).
 *
 * Deck building context (ui). The choice, the paper and the CSV arrive in a chunk of their own.
 *
 * @module components/deck/projects/ChecklistButton
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { ProjectView } from "@/lib/deck/projects/project-view";

/** The dialog's code, in a chunk of its own. */
export const checklistCode = onDemandPart("ChecklistDialog", () =>
  import("./ChecklistDialog").then((module) => module.ChecklistDialog)
);

interface ChecklistButtonProps {
  readonly project: ProjectView;
}

/** The button, and the dialog it opens. */
export function ChecklistButton({ project }: ChecklistButtonProps) {
  const t = useTranslations("projects.checklist");
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        {t("open")}
      </Button>
      <OnDemandDialog
        part={checklistCode}
        open={isOpen}
        title={t("title")}
        onClose={close}
      >
        {(ChecklistDialog) => (
          <ChecklistDialog project={project} open={isOpen} onClose={close} />
        )}
      </OnDemandDialog>
    </>
  );
}
