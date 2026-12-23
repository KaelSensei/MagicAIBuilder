"use client";
/**
 * Lazy entry to the deck's shopping list (I-71 slice 7).
 *
 * Collection (ui). `CollectionStatsPanel` renders this slot instead of
 * `ShoppingListModal`, so the list, its copy and its CSV arrive in a chunk of
 * their own instead of the builder's first load (`perf-budgets.json`), as
 * `ExportModalSlot` does for the export.
 *
 * @module deck/ShoppingListModalSlot
 */
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { ShoppingListModalProps } from "./ShoppingListModal";

/** The shopping list's code, in a chunk of its own. */
export const shoppingListModalCode = onDemandPart("ShoppingListModal", () =>
  import("./ShoppingListModal").then((module) => module.ShoppingListModal)
);

interface ShoppingListModalSlotProps extends ShoppingListModalProps {
  readonly open: boolean;
  /** Names the dialog until its code has arrived. */
  readonly loadingTitle: string;
}

/**
 * `ShoppingListModal`, loaded on demand. It is mounted only while the list is
 * open, so each opening starts afresh.
 */
export function ShoppingListModalSlot({
  open,
  loadingTitle,
  ...list
}: ShoppingListModalSlotProps) {
  return (
    <OnDemandDialog
      part={shoppingListModalCode}
      open={open}
      title={loadingTitle}
      onClose={list.onClose}
    >
      {(ShoppingListModal) => open && <ShoppingListModal {...list} />}
    </OnDemandDialog>
  );
}
