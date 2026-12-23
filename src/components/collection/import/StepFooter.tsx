/**
 * The action row of an import step, stuck to the bottom of the sheet on a phone.
 *
 * Collection context, page UI.
 *
 * @module components/collection/import/StepFooter
 */
import type { ReactNode } from "react";
import { DIALOG_FOOTER } from "@/components/ui/dialog-layout";
import { cn } from "@/components/ui/utils";

/** 44 px high on a coarse pointer (I-117 requirement 6.1). */
export const TOUCH_TARGET = "[@media(pointer:coarse)]:min-h-11";

/** Holds a step's buttons, the way back first. */
export function StepFooter({ children }: { readonly children: ReactNode }) {
  return (
    <div
      className={cn(
        DIALOG_FOOTER,
        "flex flex-wrap items-center justify-end gap-2 pt-2"
      )}
    >
      {children}
    </div>
  );
}
