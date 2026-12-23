"use client";
/**
 * The collection page's "Import" button, with the dialog it opens (I-26).
 *
 * Collection context, page UI. The file readers, the card lookup and the preview
 * load on demand, so the page's first load holds only this button.
 *
 * @module components/collection/import/CollectionImportButton
 */
import { useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { FileUp } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";

/** The import dialog's code, in a chunk of its own. */
export const collectionImportDialogCode = onDemandPart(
  "CollectionImportDialog",
  () =>
    import("./CollectionImportDialog").then(
      (module) => module.CollectionImportDialog
    )
);

/** Whether the dialog is open is the page's, since its empty state opens it too. */
export interface CollectionImportButtonProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** "Import", and the dialog that reads a collection file. */
export function CollectionImportButton({
  open,
  onOpenChange,
}: CollectionImportButtonProps) {
  const t = useTranslations("collection.import");
  const button = useRef<HTMLButtonElement>(null);
  // The empty state's own button leaves the page with the first card.
  const returnFocusFallback = useCallback(() => button.current, []);
  const close = () => onOpenChange(false);
  return (
    <>
      <Button
        ref={button}
        variant="secondary"
        onClick={() => onOpenChange(true)}
        aria-label={t("title")}
      >
        <FileUp className="h-3.5 w-3.5" aria-hidden="true" />
        {t("trigger")}
      </Button>
      <OnDemandDialog
        part={collectionImportDialogCode}
        open={open}
        title={t("title")}
        onClose={close}
        returnFocusFallback={returnFocusFallback}
      >
        {(CollectionImportDialog) => (
          <CollectionImportDialog
            open={open}
            onClose={close}
            returnFocusFallback={returnFocusFallback}
          />
        )}
      </OnDemandDialog>
    </>
  );
}
