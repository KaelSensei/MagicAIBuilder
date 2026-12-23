"use client";
/**
 * Lazy entry to the printing selector (I-71 slice 7).
 *
 * Card display (ui). The builder renders this slot instead of
 * `PrintingSelectorModal`, so the printings, the rulings and the prices arrive
 * in a chunk of their own instead of its first load (`perf-budgets.json`). The
 * collection page renders it too; the Game Changers page imports the selector as is.
 *
 * @module card/PrintingSelectorModalSlot
 */
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { ScryfallCard } from "@/lib/scryfall/types";
import type { PrintingSelectorModalProps } from "./PrintingSelectorModal";

/** The printing selector's code, in a chunk of its own. */
export const printingSelectorModalCode = onDemandPart(
  "PrintingSelectorModal",
  () =>
    import("./PrintingSelectorModal").then(
      (module) => module.PrintingSelectorModal
    )
);

interface PrintingSelectorModalSlotProps extends Omit<
  PrintingSelectorModalProps,
  "card"
> {
  /** The card whose printings to show; `null` while the selector is closed. */
  readonly card: ScryfallCard | null;
}

/**
 * `PrintingSelectorModal` for `card`, loaded on demand. Mounted closed, it
 * loads the code once the page is idle; a press before then shows the dialog's
 * loading state under the card's name, and a chunk that fails says so there,
 * with Try again (`OnDemandDialog`). As before, the selector itself is mounted
 * only while a card is shown, so each opening starts afresh.
 */
export function PrintingSelectorModalSlot({
  card,
  ...actions
}: PrintingSelectorModalSlotProps) {
  return (
    <OnDemandDialog
      part={printingSelectorModalCode}
      open={card !== null}
      title={card?.name ?? ""}
      onClose={actions.onClose}
    >
      {(PrintingSelectorModal) =>
        card && <PrintingSelectorModal card={card} {...actions} />
      }
    </OnDemandDialog>
  );
}
