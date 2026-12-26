"use client";
/**
 * Adds a precon's box to the signed-in player's collection and undoes it, from
 * its page (I-17, "I bought this precon").
 *
 * The requests load on the press, in a chunk of their own
 * (`collection/precon-box/save-box`). What an undo needs lives in the page: a
 * collection row keeps no trace of the box its copies came from, so the undo is
 * offered until the player leaves the page, and no later.
 *
 * @module hooks/useBoughtPrecon
 */
import { useRef, useState } from "react";
import { onDemandPart } from "@/lib/async/on-demand-part";
import { boxOf, type CopyCounts } from "@/lib/collection/precon-box/box-copies";
import type { BoxRefusal } from "@/lib/collection/precon-box/save-box";
import type { OpenablePrecon } from "@/hooks/useOpenPrecon";

const saveBoxCode = onDemandPart(
  "SavePreconBox",
  () => import("@/lib/collection/precon-box/save-box")
);

/** What the last press did. */
export type BoughtPreconNotice =
  | { readonly kind: "added" }
  | { readonly kind: "taken-back"; readonly copies: number }
  | {
      readonly kind: "refused";
      readonly action: "add" | "undo";
      readonly reason: BoxRefusal;
    };

/** Which request is on its way. */
export type BoughtPreconWork = "adding" | "undoing";

/** @returns where the box stands, and the actions; a press while one is on its way is ignored */
export function useBoughtPrecon({ summary, list }: OpenablePrecon) {
  const isWorking = useRef(false);
  const [work, setWork] = useState<BoughtPreconWork | null>(null);
  const [notice, setNotice] = useState<BoughtPreconNotice | null>(null);
  const [isAsking, setIsAsking] = useState(false);
  /** The copies held before the last add; null without an add to undo. */
  const [undoTo, setUndoTo] = useState<CopyCounts | null>(null);

  const box = {
    ref: { precon: summary.id, version: summary.version },
    copies: boxOf(list),
  };
  const refuse = (action: "add" | "undo", reason: BoxRefusal) =>
    setNotice({ kind: "refused", action, reason });

  async function runAlone(
    next: BoughtPreconWork,
    run: () => Promise<void>
  ): Promise<void> {
    if (isWorking.current) return;
    isWorking.current = true;
    setWork(next);
    setNotice(null);
    await run();
    isWorking.current = false;
    setWork(null);
  }

  /** @param evenIfHeld - the player answered that they own another box */
  const add = (evenIfHeld = false): Promise<void> =>
    runAlone("adding", async () => {
      setIsAsking(false);
      const code = await loadedCode();
      if (code === null) return refuse("add", "failed");
      const outcome = await code.addToCollection(box, { evenIfHeld });
      switch (outcome.status) {
        case "added":
          setUndoTo(outcome.before);
          return setNotice({ kind: "added" });
        case "already-held":
          return setIsAsking(true);
        default:
          return refuse("add", outcome.status);
      }
    });

  const undo = (): Promise<void> =>
    runAlone("undoing", async () => {
      if (undoTo === null) return;
      const code = await loadedCode();
      if (code === null) return refuse("undo", "failed");
      const outcome = await code.takeBack(box, undoTo);
      if (outcome.status === "taken-back") {
        setUndoTo(null);
        return setNotice({ kind: "taken-back", copies: outcome.copies });
      }
      // Undone or not, nobody knows: a second undo could take more than the add put in.
      if (outcome.status === "unknown") setUndoTo(null);
      refuse("undo", outcome.status);
    });

  return {
    work,
    notice,
    canUndo: undoTo !== null,
    isAsking,
    add,
    undo,
    /** The player owns one box only. */
    dismissQuestion: () => setIsAsking(false),
  };
}

async function loadedCode() {
  await saveBoxCode.load();
  const code = saveBoxCode.state();
  return code.status === "ready" ? code.value : null;
}
