"use client";
/**
 * A dialog whose code loads on demand, in a chunk of its own (I-71 slice 7).
 *
 * Shared UI. A slot module (`ExportModalSlot`, `BracketAuditDialogSlot`)
 * renders this around the dialog it loads. The dialog's code is loaded once
 * the player opens it. When that load fails, the failure stays in the dialog:
 * the shared `Modal`, under the dialog's own title, says so and offers Try
 * again, which imports the code again, and the rest of the page stays usable.
 *
 * @module ui/OnDemandDialog
 */
import type { ReactNode } from "react";
import type { OnDemandPart } from "@/lib/async/on-demand-part";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { Modal } from "./Modal";
import { OnDemandFailure } from "./OnDemandFailure";

/** The dialog's code, and whether the player has it open. */
export interface OnDemandDialogProps<T> {
  /** The dialog's code, created once in its slot module. */
  readonly part: OnDemandPart<T>;
  /** Whether the player has the dialog open. */
  readonly open: boolean;
  /** The dialog's own title, which names it until its code has arrived. */
  readonly title: string;
  /** Closes the dialog. */
  readonly onClose: () => void;
  /** Renders the dialog from its loaded code, open or closed. */
  readonly children: (code: T) => ReactNode;
}

/**
 * The dialog from its loaded code; while it is open and its code has failed
 * to load, the failure and Try again under the dialog's title.
 */
export function OnDemandDialog<T>({
  part,
  open,
  title,
  onClose,
  children,
}: OnDemandDialogProps<T>) {
  const code = useOnDemandPart(part, open);
  if (code.status === "ready") return children(code.value);
  if (!open || code.status !== "failed") return null;
  return (
    <Modal open onClose={onClose} title={title}>
      <div className="px-5 py-4">
        <OnDemandFailure onRetry={() => void part.load()} />
      </div>
    </Modal>
  );
}
