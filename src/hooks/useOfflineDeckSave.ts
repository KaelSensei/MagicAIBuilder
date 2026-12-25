"use client";
/**
 * The steps of saving a deck on the device, for its dialog (I-19 slices 2 and
 * 5): reading the deck, the player's choice, the download, its end.
 *
 * Holds the state and the cancel only; the use case is `offline/save-deck`.
 *
 * @module hooks/useOfflineDeckSave
 */
import { useCallback, useEffect, useRef, useState } from "react";
import type { OfflineCopy } from "@/lib/offline/copy-store";
import type {
  DeckSaver,
  SavePlan,
  SaveProgress,
  SaveRefusal,
} from "@/lib/offline/save-deck";

/** Where the dialog is. */
export type OfflineSaveStep =
  | { readonly kind: "preparing" }
  | { readonly kind: "ready"; readonly plan: SavePlan }
  | { readonly kind: "saving"; readonly progress: SaveProgress }
  | {
      readonly kind: "saved";
      readonly copy: OfflineCopy;
      readonly readableUntil: number;
    }
  | { readonly kind: "refused"; readonly reason: SaveRefusal }
  | { readonly kind: "deleted" };

/** The step and what the player can do from it. */
export interface OfflineDeckSave {
  readonly step: OfflineSaveStep;
  /** Downloads as planned. */
  readonly start: (plan: SavePlan) => Promise<void>;
  /** Reads the deck again, and waits for the player's choice. */
  readonly prepare: () => Promise<void>;
  /** Reads the deck again and downloads at once what is missing. */
  readonly complete: () => Promise<void>;
  /** Stops the download. */
  readonly cancel: () => void;
  /** Deletes the saved copy. */
  readonly remove: () => Promise<void>;
}

/**
 * Reads the deck as soon as it is mounted. Unmounting stops a download.
 *
 * @param deckId - the deck to save
 * @param options.locale - the language of the page to save
 * @param options.saver - the use case; keep it stable across renders
 */
export function useOfflineDeckSave(
  deckId: string,
  { locale, saver }: { readonly locale: string; readonly saver: DeckSaver }
): OfflineDeckSave {
  const [step, setStep] = useState<OfflineSaveStep>({ kind: "preparing" });
  // What runs now. An answer that comes after its turn is over is dropped.
  const turn = useRef<AbortController | null>(null);

  const begin = useCallback(() => {
    turn.current?.abort();
    const current = new AbortController();
    turn.current = current;
    return {
      signal: current.signal,
      show: (next: OfflineSaveStep) => {
        if (turn.current === current) setStep(next);
      },
    };
  }, []);

  const start = useCallback(
    async (plan: SavePlan) => {
      const { signal, show } = begin();
      const answer = await saver.save(plan, {
        locale,
        signal,
        onProgress: (progress) => show({ kind: "saving", progress }),
      });
      show(
        answer.kind === "saved"
          ? {
              kind: "saved",
              copy: answer.copy,
              readableUntil: plan.readableUntil,
            }
          : answer
      );
    },
    [begin, locale, saver]
  );

  const prepare = useCallback(async () => {
    const { show } = begin();
    show({ kind: "preparing" });
    const answer = await saver.plan(deckId);
    show(
      answer.kind === "planned" ? { kind: "ready", plan: answer.plan } : answer
    );
  }, [begin, deckId, saver]);

  const complete = useCallback(async () => {
    const { signal, show } = begin();
    show({ kind: "preparing" });
    const answer = await saver.plan(deckId);
    if (signal.aborted) return;
    if (answer.kind === "planned") await start(answer.plan);
    else show(answer);
  }, [begin, deckId, saver, start]);

  const remove = useCallback(async () => {
    const { show } = begin();
    await saver.remove();
    show({ kind: "deleted" });
  }, [begin, saver]);

  useEffect(() => {
    void prepare();
    return () => {
      turn.current?.abort();
      turn.current = null;
    };
  }, [prepare]);

  const cancel = useCallback(() => turn.current?.abort(), []);

  return { step, start, prepare, complete, cancel, remove };
}
