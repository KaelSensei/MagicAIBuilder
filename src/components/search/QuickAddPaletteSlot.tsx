"use client";
/**
 * Lazy entry to the quick-add palette (I-71 slice 7).
 *
 * Card catalog, quick add (I-37). `QuickAddPaletteHost` renders this slot
 * instead of `QuickAddPalette`, so the line, its keys and its results arrive in
 * a chunk of their own instead of the builder's first load
 * (`perf-budgets.json`), as `BulkEditModalSlot` does for Bulk Edit. The line
 * itself is there from the first press, so no letter typed after Ctrl+K is lost.
 *
 * @module search/QuickAddPaletteSlot
 */
import { useCallback, useRef } from "react";
import { useTranslations } from "next-intl";
import { OnDemandDialog } from "@/components/ui/OnDemandDialog";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { QuickAddLine } from "./QuickAddLine";
import type { QuickAddPaletteProps } from "./QuickAddPalette";

/** The palette's code, in a chunk of its own. */
export const quickAddPaletteCode = onDemandPart("QuickAddPalette", () =>
  import("./QuickAddPalette").then((module) => module.QuickAddPalette)
);

/**
 * `QuickAddPalette`, loaded on demand, with the same props. Its code loads once
 * the builder is idle; a press before then shows the line to type in over the
 * dialog's loading state, and the palette goes on from what was typed. A chunk
 * that fails says so in the dialog, with Try again (`OnDemandDialog`).
 */
export function QuickAddPaletteSlot(props: QuickAddPaletteProps) {
  const t = useTranslations("search.quickAdd");
  const line = useRef<HTMLInputElement>(null);
  const placeFocus = useCallback(() => line.current?.focus(), []);
  return (
    <OnDemandDialog
      part={quickAddPaletteCode}
      open={props.open}
      title={t("title")}
      onClose={() => props.onOpenChange(false)}
      standIn={{
        placeFocus,
        control: (
          <QuickAddLine
            ref={line}
            text={props.text}
            onTextChange={props.onTextChange}
            expanded={false}
          />
        ),
      }}
    >
      {(QuickAddPalette) => <QuickAddPalette {...props} />}
    </OnDemandDialog>
  );
}
