"use client";
/**
 * The checklist of a project to print or to download: blank, or with what each slot holds
 * (I-113 4.3).
 *
 * Deck building context (ui), loaded on demand by `ChecklistButton`. Nothing is asked of the server:
 * the checklist says what the page shows.
 *
 * @module components/deck/projects/ChecklistDialog
 */
import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Download, Printer } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  projectChecklistCsv,
  type ChecklistKind,
} from "@/lib/deck/projects/project-checklist";
import type { ProjectView } from "@/lib/deck/projects/project-view";
import { downloadTextFile } from "@/lib/download-text-file";
import { fileStem } from "@/lib/text/slug";
import { usePrintChecklist } from "./use-print-checklist";

const KINDS = [
  { kind: "filled", hint: "filledHint" },
  { kind: "blank", hint: "blankHint" },
] as const satisfies readonly { readonly kind: ChecklistKind; hint: string }[];

interface ChecklistDialogProps {
  readonly project: ProjectView;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** The dialog; it starts on the filled checklist each time it opens. */
export function ChecklistDialog({
  project,
  open,
  onClose,
}: ChecklistDialogProps) {
  const t = useTranslations("projects.checklist");
  return (
    <Modal open={open} onClose={onClose} title={t("title")}>
      <ChecklistChoice project={project} />
    </Modal>
  );
}

function ChecklistChoice({ project }: Pick<ChecklistDialogProps, "project">) {
  const t = useTranslations("projects.checklist");
  const name = useId();
  const [chosen, setChosen] = useState<ChecklistKind>("filled");
  const print = usePrintChecklist(project);
  const download = () =>
    downloadTextFile(
      projectChecklistCsv(project.slots, chosen),
      `${fileStem(t(`file.${chosen}`, { name: project.name }))}.csv`,
      "text/csv;charset=utf-8;"
    );
  return (
    <div className="space-y-4 px-5 py-4 text-sm text-[var(--text-primary)]">
      <fieldset className="space-y-2">
        <legend className="mb-2 font-medium">{t("kind")}</legend>
        {KINDS.map(({ kind, hint }) => (
          <div key={kind}>
            <label
              className={cn("flex items-center gap-2 py-1", TOUCH_MIN_HEIGHT)}
            >
              <input
                type="radio"
                name={name}
                value={kind}
                aria-describedby={`${name}-${kind}`}
                checked={kind === chosen}
                onChange={() => setChosen(kind)}
                className="accent-[var(--accent)]"
              />
              {t(kind)}
            </label>
            <p
              id={`${name}-${kind}`}
              className="pl-5 text-xs text-[var(--text-secondary)]"
            >
              {t(hint)}
            </p>
          </div>
        ))}
      </fieldset>
      <div className="grid gap-2 sm:grid-cols-2">
        <Button variant="secondary" onClick={() => print(chosen)}>
          <Printer className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t("print")}
        </Button>
        <Button variant="secondary" onClick={download}>
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          {t("download")}
        </Button>
      </div>
    </div>
  );
}
