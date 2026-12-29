"use client";
/**
 * The Bulk Edit button of a build, and the lazy entry to its dialog.
 *
 * Deck building (ui), loaded with `BuildScreen`. The decklist parser and the card lookups arrive
 * with the dialog, once the screen is idle or the button is pressed.
 *
 * @module builder/builds/BuildBulkEditSlot
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { BuildBulkEditModalProps } from "./BuildBulkEditModal";

/** The dialog's code, in a chunk of its own. */
export const buildBulkEditCode = onDemandPart("BuildBulkEditModal", () =>
  import("./BuildBulkEditModal").then((module) => module.BuildBulkEditModal)
);

/** The button, and the dialog it opens. */
export function BuildBulkEditButton(
  props: Omit<BuildBulkEditModalProps, "open" | "onOpenChange">
) {
  const t = useTranslations();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button
        variant="secondary"
        aria-haspopup="dialog"
        onClick={() => setIsOpen(true)}
      >
        <FileText className="h-4 w-4" aria-hidden />
        {t("builder.actionLabels.bulkEdit")}
      </Button>
      <OnDemandDialog
        part={buildBulkEditCode}
        open={isOpen}
        title={t("deck.bulkEdit.title", { name: props.name })}
        onClose={() => setIsOpen(false)}
      >
        {(BuildBulkEditModal) => (
          <BuildBulkEditModal
            {...props}
            open={isOpen}
            onOpenChange={setIsOpen}
          />
        )}
      </OnDemandDialog>
    </>
  );
}
