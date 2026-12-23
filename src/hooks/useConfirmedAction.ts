"use client";
/**
 * The state of a change the player confirmed in a dialog: on its way, or
 * refused and why. The dialog stays open after a refusal, so trying again is
 * one press and nothing typed is lost.
 *
 * @module hooks/useConfirmedAction
 */
import { useState } from "react";

/** What a dialog reads to draw itself, and what its confirming button calls. */
export interface ConfirmedAction<Failure> {
  /** The change is on its way. */
  readonly busy: boolean;
  /** Why the last try failed; null before one, and while a new one runs. */
  readonly failure: Failure | null;
  /** Sends the change. */
  readonly confirm: () => Promise<void>;
  /** Forgets the last failure, for a dialog that stays mounted between two questions. */
  readonly reset: () => void;
}

/**
 * Runs a confirmed change and keeps its state.
 *
 * @param act - sends the change; answers null once it is done, or why it is
 *   not. It must not reject
 * @param onDone - runs once the change is done, to close the dialog
 */
export function useConfirmedAction<Failure>(
  act: () => Promise<Failure | null>,
  onDone: () => void
): ConfirmedAction<Failure> {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);

  const confirm = async () => {
    setBusy(true);
    setFailure(null);
    try {
      const refused = await act();
      if (refused === null) onDone();
      // Wrapped: a failure that is itself a function would read as an updater.
      else setFailure(() => refused);
    } finally {
      setBusy(false);
    }
  };

  return { busy, failure, confirm, reset: () => setFailure(null) };
}
