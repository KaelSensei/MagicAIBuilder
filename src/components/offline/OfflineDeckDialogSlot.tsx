"use client";
/**
 * Lazy entry to the offline dialog (I-19), so that a page pays for it only
 * when a player opens it. A chunk that fails to load says so, with Try again
 * (`OnDemandDialog`).
 *
 * @module components/offline/OfflineDeckDialogSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { OfflineDeckDialogProps } from "./OfflineDeckDialog";

/** The dialog's code, in a chunk of its own. */
const offlineDeckDialogCode = onDemandPart("OfflineDeckDialog", () =>
  import("./OfflineDeckDialog").then((module) => module.OfflineDeckDialog)
);

/** `OfflineDeckDialog`, loaded on demand and open while mounted. */
export function OfflineDeckDialogSlot(props: OfflineDeckDialogProps) {
  const t = useTranslations("offline.dialog");
  return (
    <OnDemandDialog
      part={offlineDeckDialogCode}
      open
      title={t("title", { name: props.deck.name })}
      onClose={props.onClose}
    >
      {(OfflineDeckDialog) => <OfflineDeckDialog {...props} />}
    </OnDemandDialog>
  );
}
