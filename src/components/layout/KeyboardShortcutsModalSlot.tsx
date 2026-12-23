"use client";
/**
 * Lazy entry to the keyboard shortcut list (I-71 slice 7).
 *
 * Shared UI. The builder renders this slot instead of `KeyboardShortcutsModal`,
 * whose code arrives in a chunk of its own, once the page is idle or at the
 * first press, instead of the builder's first load (`perf-budgets.json`).
 *
 * @module layout/KeyboardShortcutsModalSlot
 */
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { useUIStore } from "@/lib/ui/store";

/** The shortcut list's code, in a chunk of its own. */
export const keyboardShortcutsModalCode = onDemandPart(
  "KeyboardShortcutsModal",
  () =>
    import("./KeyboardShortcutsModal").then(
      (module) => module.KeyboardShortcutsModal
    )
);

/** `KeyboardShortcutsModal`, loaded on demand; `?` or the button opens it. */
export function KeyboardShortcutsModalSlot() {
  const t = useTranslations("common.shortcuts");
  const open = useUIStore((s) => s.showKeyboardModal);
  const setOpen = useUIStore((s) => s.setShowKeyboardModal);
  return (
    <OnDemandDialog
      part={keyboardShortcutsModalCode}
      open={open}
      title={t("title")}
      onClose={() => setOpen(false)}
    >
      {(KeyboardShortcutsModal) => <KeyboardShortcutsModal />}
    </OnDemandDialog>
  );
}
