"use client";
/**
 * The lazy entry to the dialog that asks which printings a copy takes (I-57 slice 8, I-71 slice 7).
 *
 * Deck building (ui), for the public deck page and the share page, which have no room for a window
 * in their first load. Mounted once a player with a printing rule asks for a copy: nobody else
 * loads the dialog.
 *
 * @module deck/ForkPrintingsSlot
 */
import { OnDemandLoadStatus } from "@/components/ui/OnDemandLoadStatus";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";

const forkPrintingsCode = onDemandPart("ForkPrintingsDialog", () =>
  import("./ForkPrintingsDialog").then((module) => module.ForkPrintingsDialog)
);

interface ForkPrintingsSlotProps {
  readonly deckId: string;
  readonly buildSlug?: string;
  readonly onClose: () => void;
}

/** The dialog once its code is there; until then, or when it cannot load, a line that says so. */
export function ForkPrintingsSlot(props: ForkPrintingsSlotProps) {
  const dialog = useOnDemandPart(forkPrintingsCode, true);
  return dialog.status === "ready" ? (
    <dialog.value {...props} />
  ) : (
    <OnDemandLoadStatus status={dialog.status} className="mt-2" />
  );
}
