"use client";
/**
 * "Paste a list": the text, then what it would change, then what it changed (I-56 requirement 1.6).
 *
 * Collection context (ui), loaded on demand by `WantedTextButtons.tsx`.
 *
 * @module components/collection/wanted/PasteWantedDialog
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import type { WantedListWrites } from "@/hooks/useWantedList";
import { LeftOutLines } from "./LeftOutLines";
import { PastePreview } from "./PastePreview";
import { PasteText } from "./PasteText";
import { StepHeading } from "./StepHeading";
import { usePasteWanted, type PasteFlow } from "./use-paste-wanted";
import { usePasteWords } from "./use-paste-words";

interface PasteWantedDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly onPaste: WantedListWrites["paste"];
}

/** What the paste came to, with the lines that still wait for a correction. */
function PasteDone({
  step,
  onAnother,
  onClose,
}: {
  readonly step: Extract<PasteFlow["step"], { readonly kind: "done" }>;
  readonly onAnother: () => void;
  readonly onClose: () => void;
}) {
  const t = useTranslations("collection.wanted");
  const words = usePasteWords();
  return (
    <div className="space-y-4">
      <StepHeading>{words.done(step.added, step.listed)}</StepHeading>
      <LeftOutLines lines={step.leftOut} />
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onAnother}>
          {t("paste.another")}
        </Button>
        <Button onClick={onClose}>{t("form.close")}</Button>
      </div>
    </div>
  );
}

/** The dialog. */
export function PasteWantedDialog({
  open,
  onClose,
  onPaste,
}: PasteWantedDialogProps) {
  const t = useTranslations("collection.wanted.paste");
  const flow = usePasteWanted(onPaste);
  const close = () => {
    flow.leave();
    onClose();
  };

  const content = () => {
    const { step } = flow;
    switch (step.kind) {
      case "text":
        return (
          <PasteText flow={flow} takesFocus={step.isBack} onClose={close} />
        );
      case "preview":
        return <PastePreview step={step} flow={flow} />;
      case "done":
        return <PasteDone step={step} onAnother={flow.back} onClose={close} />;
      default: {
        const unhandled: never = step;
        return unhandled;
      }
    }
  };

  return (
    <Modal
      open={open}
      onClose={close}
      maxWidth="max-w-xl"
      className="max-h-[90dvh] overflow-y-auto p-4 text-sm text-[var(--text-secondary)] sm:p-6"
      showClose={false}
    >
      <ModalTitle className="mb-4 text-lg font-semibold text-[var(--text-primary)]">
        {t("title")}
      </ModalTitle>
      {/* There from the start, so that a screen reader hears what it comes to say. */}
      <output className="sr-only">{flow.busy && t(flow.busy)}</output>
      {content()}
    </Modal>
  );
}
