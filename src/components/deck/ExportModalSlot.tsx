"use client";
/**
 * Lazy entry to the builder's export dialog (I-71 slice 7).
 *
 * Deck building (ui). The builder page renders this slot instead of
 * `ExportModal`, so the export formats and their checks arrive in a chunk of
 * their own instead of the page's first load (`perf-budgets.json`), as
 * `HeaderDeckActionsSlot` does for the header's deck actions.
 *
 * The slot is mounted with the builder, closed, and opens on the UI store's
 * export flag (the Export button, Ctrl/Cmd+E), as `KeyboardShortcutsModalSlot`
 * reads its own. So the chunk is loaded once the builder is idle; a press
 * before then shows the dialog's loading state, and a chunk that fails to
 * load says so in the dialog, with Try again (`OnDemandDialog`).
 *
 * @module deck/ExportModalSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { Deck } from "@/lib/deck/types";
import { useUIStore } from "@/lib/ui/store";

/** The export dialog's code, in a chunk of its own. */
export const exportModalCode = onDemandPart("ExportModal", () =>
  import("./ExportModal").then((module) => module.ExportModal)
);

/**
 * The export dialog of `deck`, loaded on demand. As before, `ExportModal`
 * itself is mounted only while the export is open, so each export starts
 * afresh.
 */
export function ExportModalSlot({ deck }: { readonly deck: Deck }) {
  const t = useTranslations("deck.export");
  const open = useUIStore((s) => s.showExportModal);
  const setOpen = useUIStore((s) => s.setShowExportModal);
  const close = () => setOpen(false);
  return (
    <OnDemandDialog
      part={exportModalCode}
      open={open}
      title={t("title")}
      onClose={close}
    >
      {(ExportModal) => open && <ExportModal deck={deck} onClose={close} />}
    </OnDemandDialog>
  );
}
