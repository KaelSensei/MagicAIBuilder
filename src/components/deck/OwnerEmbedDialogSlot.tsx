"use client";
/**
 * Lazy entry to the embed dialog of the builder's share menu (I-71 slice 7):
 * the menu renders this once its "Embed this deck" is pressed, and the dialog's
 * code arrives in a chunk of its own.
 *
 * @module components/deck/OwnerEmbedDialogSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";

const ownerEmbedCode = onDemandPart("OwnerEmbedDialog", () =>
  import("./OwnerEmbedDialog").then((module) => module.OwnerEmbedDialog)
);

interface OwnerEmbedDialogSlotProps {
  readonly deckId: string;
  readonly onClose: () => void;
  /** Where focus goes on close: the menu that held the opener has closed. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** The dialog, open for as long as it is mounted. */
export function OwnerEmbedDialogSlot(props: OwnerEmbedDialogSlotProps) {
  const t = useTranslations("deck.embed");
  const { onClose, returnFocusFallback } = props;
  return (
    <OnDemandDialog
      part={ownerEmbedCode}
      open
      title={t("title")}
      onClose={onClose}
      returnFocusFallback={returnFocusFallback}
    >
      {(OwnerEmbedDialog) => <OwnerEmbedDialog {...props} />}
    </OnDemandDialog>
  );
}
