"use client";
/**
 * "Fill from my decks": the decks, then what they would change of the wanted list, then what they
 * changed (I-56 slice 2).
 *
 * Collection context (ui), loaded on demand by `FillFromDecksButton.tsx`.
 *
 * @module components/collection/wanted/fill/FillFromDecksDialog
 */
import { useTranslations } from "next-intl";
import { StepHeading } from "@/components/collection/wanted/StepHeading";
import { Button } from "@/components/ui/Button";
import { Modal, ModalTitle } from "@/components/ui/Modal";
import type { WantedListWrites } from "@/hooks/useWantedList";
import { ChooseDecks } from "./ChooseDecks";
import { FillPreviewStep } from "./FillPreviewStep";
import { useFillFromDecks } from "./use-fill-from-decks";
import { useFillWords, type Filled } from "./use-fill-words";

interface FillFromDecksDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly writeMany: WantedListWrites["many"];
}

/** What the confirmation came to. */
function FillDone({
  filled,
  onAgain,
  onClose,
}: {
  readonly filled: Filled;
  readonly onAgain: () => void;
  readonly onClose: () => void;
}) {
  const t = useTranslations("collection.wanted");
  const words = useFillWords();
  return (
    <div className="space-y-4">
      <StepHeading>{words.done(filled)}</StepHeading>
      <p>{t("fill.yours")}</p>
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onAgain}>
          {t("fill.again")}
        </Button>
        <Button onClick={onClose}>{t("form.close")}</Button>
      </div>
    </div>
  );
}

/** The dialog. */
export function FillFromDecksDialog({
  open,
  onClose,
  writeMany,
}: FillFromDecksDialogProps) {
  const t = useTranslations("collection.wanted.fill");
  const flow = useFillFromDecks(open, writeMany);
  const close = () => {
    flow.leave();
    onClose();
  };

  const content = () => {
    const { step } = flow;
    switch (step.kind) {
      case "decks":
        return <ChooseDecks flow={flow} onClose={close} />;
      case "preview":
        return <FillPreviewStep step={step} flow={flow} />;
      case "done":
        return (
          <FillDone filled={step.filled} onAgain={flow.back} onClose={close} />
        );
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
