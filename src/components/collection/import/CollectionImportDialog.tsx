"use client";
/**
 * The collection import dialog (I-26): a sheet from the bottom edge on a phone,
 * a centred box from `sm` up.
 *
 * Collection context, page UI. The steps live inside the dialog's content, which
 * Radix unmounts on close, so each opening starts on the file choice.
 *
 * @module components/collection/import/CollectionImportDialog
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import {
  DIALOG_CLOSE_TARGET,
  DIALOG_POSITION,
} from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";
import { useDialogFocusReturn } from "@/hooks/useDialogFocusReturn";
import type { PrintingAnswers } from "@/lib/collection/import/resolve-printings";
import { ChooseFileStep } from "./ChooseFileStep";
import { ColumnsStep } from "./ColumnsStep";
import { LookupStep } from "./LookupStep";
import { PreviewStep } from "./PreviewStep";
import { useCollectionImport } from "./use-collection-import";

/** Props of {@link CollectionImportDialog}. */
export interface CollectionImportDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  /** Where focus goes on close when the opener has left the page. Keep it stable. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** Reads a collection file, previews what it would change, and saves it on confirmation. */
export function CollectionImportDialog({
  open,
  onClose,
  returnFocusFallback,
}: CollectionImportDialogProps) {
  const t = useTranslations("collection.import");
  const focusReturn = useDialogFocusReturn(returnFocusFallback);
  const [answers] = useState<PrintingAnswers>(() => new Map());
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 bg-black/60" />
        <Dialog.Content
          {...focusReturn}
          className={cn(
            DIALOG_POSITION,
            "flex flex-col gap-4 rounded-t-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-5 pb-0 text-sm text-[var(--text-primary)] shadow-[var(--lumen-shadow-lg)] sm:max-h-[85dvh] sm:w-[600px] sm:max-w-[90vw] sm:overflow-y-auto sm:rounded-[var(--lumen-radius-xl)] sm:p-6 sm:pb-0"
          )}
        >
          <div className="flex items-center justify-between">
            <Dialog.Title className="text-base font-semibold">
              {t("title")}
            </Dialog.Title>
            <Dialog.Close
              aria-label={t("close")}
              className={cn(
                DIALOG_CLOSE_TARGET,
                "rounded text-[var(--text-secondary)] transition-colors hover:text-[var(--text-primary)]"
              )}
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </Dialog.Close>
          </div>
          <ImportSteps answers={answers} onSaved={onClose} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function ImportSteps(
  props: Readonly<{ answers: PrintingAnswers; onSaved: () => void }>
) {
  const flow = useCollectionImport(props);
  const { step } = flow;
  switch (step.kind) {
    case "choose":
      return <ChooseFileStep step={step} onChoose={flow.chooseFile} />;
    case "columns":
      return (
        <ColumnsStep
          chosen={step.chosen}
          onChange={flow.showColumns}
          onBack={flow.restart}
          onNext={flow.lookUp}
        />
      );
    case "lookup":
      return (
        <LookupStep
          step={step}
          onCancel={() => flow.showColumns(step.chosen)}
          onRetry={() => void flow.lookUp(step.chosen)}
        />
      );
    case "preview":
      return (
        <PreviewStep
          preview={step}
          onBack={() => flow.showColumns(step.chosen)}
          onConfirm={(plan) => void flow.save(step, plan)}
        />
      );
    default: {
      const unknown: never = step;
      return unknown;
    }
  }
}
