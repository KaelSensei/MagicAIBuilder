"use client";
/**
 * Lazy entry to the builder's export dialog (I-71 slice 7).
 *
 * Deck building (ui). The builder page renders this slot instead of
 * `ExportModal`, so the export formats and their checks arrive in a chunk of
 * their own instead of the page's first load (`perf-budgets.json`), as
 * `HeaderDeckActionsSlot` does for the header's deck actions. A chunk that
 * fails to load says so in the dialog, with Try again (`OnDemandDialog`).
 *
 * @module deck/ExportModalSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { Deck } from "@/lib/deck/types";

/** The export dialog's code, in a chunk of its own. */
export const exportModalCode = onDemandPart("ExportModal", () =>
  import("./ExportModal").then((module) => module.ExportModal)
);

/** What the builder passes to the export dialog. */
interface ExportModalSlotProps {
  /** The deck to export. */
  readonly deck: Deck;
  /** Closes the dialog. */
  readonly onClose: () => void;
}

/**
 * `ExportModal`, loaded on demand, with the same props: the builder mounts it
 * only once the player asks for an export. Until the chunk arrives it renders
 * nothing.
 */
export function ExportModalSlot({ deck, onClose }: ExportModalSlotProps) {
  const t = useTranslations("deck.export");
  return (
    <OnDemandDialog
      part={exportModalCode}
      open
      title={t("title")}
      onClose={onClose}
    >
      {(ExportModal) => <ExportModal deck={deck} onClose={onClose} />}
    </OnDemandDialog>
  );
}
