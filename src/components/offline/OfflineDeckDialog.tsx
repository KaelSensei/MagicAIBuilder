"use client";
/**
 * Saves one deck on the device (I-19 slices 2 and 5): what it costs, the
 * download, and what is saved now.
 *
 * Loaded on the press that opens it (`OfflineDeckButton`). Closing it during a
 * download cancels the download and says so; it closes on the next press.
 *
 * @module components/offline/OfflineDeckDialog
 */
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { MODAL_PHONE_SHEET } from "@/components/ui/dialog-layout";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/components/ui/utils";
import {
  useOfflineDeckSave,
  type OfflineDeckSave,
} from "@/hooks/useOfflineDeckSave";
import { browserDeckSaver } from "@/lib/offline/browser-device";
import type { DeckSaver } from "@/lib/offline/save-deck";
import { DownloadStep } from "./DownloadStep";
import { ReadyStep } from "./ReadyStep";
import { PreparingStep, DeletedStep, RefusedStep } from "./PlainSteps";
import { SavedStep } from "./SavedStep";

/** Props of {@link OfflineDeckDialog}. */
export interface OfflineDeckDialogProps {
  readonly deck: { readonly id: string; readonly name: string };
  readonly onClose: () => void;
  /** The use case; this device's when left out. */
  readonly saver?: DeckSaver;
}

/** What the dialog shows for the step it is at. */
function StepView({
  save,
  deckId,
}: {
  readonly save: OfflineDeckSave;
  readonly deckId: string;
}) {
  const { step } = save;
  switch (step.kind) {
    case "preparing":
      return <PreparingStep />;
    case "ready":
      return <ReadyStep plan={step.plan} deckId={deckId} save={save} />;
    case "saving":
      return <DownloadStep progress={step.progress} onCancel={save.cancel} />;
    case "saved":
      return (
        <SavedStep
          copy={step.copy}
          readableUntil={step.readableUntil}
          save={save}
        />
      );
    case "refused":
      return (
        <RefusedStep reason={step.reason} onRetry={() => void save.prepare()} />
      );
    case "deleted":
      return <DeletedStep />;
    default: {
      const unreachable: never = step;
      return unreachable;
    }
  }
}

/** The dialog, open for as long as it is mounted. */
export function OfflineDeckDialog({
  deck,
  onClose,
  saver,
}: OfflineDeckDialogProps) {
  const t = useTranslations("offline.dialog");
  const locale = useLocale();
  const [usedSaver] = useState(() => saver ?? browserDeckSaver());
  const save = useOfflineDeckSave(deck.id, { locale, saver: usedSaver });
  const isSaving = save.step.kind === "saving";

  return (
    <Modal
      open
      onClose={isSaving ? save.cancel : onClose}
      title={t("title", { name: deck.name })}
      className={cn(MODAL_PHONE_SHEET, "max-h-dvh overflow-y-auto")}
    >
      <div className="space-y-4 px-5 py-4 text-sm text-[var(--text-secondary)]">
        <StepView save={save} deckId={deck.id} />
      </div>
    </Modal>
  );
}
