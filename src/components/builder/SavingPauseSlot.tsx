"use client";
/**
 * Lazy entry to the "Saving is paused" notice and to what keeps the edits
 * meanwhile (I-71 slice 11).
 *
 * Deck building (ui). Both arrive in a chunk of their own once the builder is
 * idle, never when the outage starts: the network may be what is down. When
 * the chunk does not arrive, a failed save rolls back and says so, as before.
 *
 * @module builder/SavingPauseSlot
 */
import { useOnDemandPart, useWarmUpWhenIdle } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";

/** The notice's code, in a chunk of its own. */
export const savingPauseCode = onDemandPart("SavingPause", () =>
  import("./SavingPause").then((module) => module.SavingPause)
);

/** `SavingPause`, loaded once the builder is idle; nothing on screen until then. */
export function SavingPauseSlot() {
  useWarmUpWhenIdle(savingPauseCode);
  const code = useOnDemandPart(savingPauseCode, false);
  return code.status === "ready" ? <code.value /> : null;
}
