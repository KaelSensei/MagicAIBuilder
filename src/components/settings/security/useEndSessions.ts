"use client";
/**
 * Ends sessions from Settings → Security and keeps what to tell the player:
 * under way, done, or not done.
 *
 * @module components/settings/security/useEndSessions
 */
import { useState } from "react";
import type { ProofNeeded } from "@/lib/auth/reauthentication/prove-ownership";
import type { EndOutcome } from "./security-request";

/** What the section shows of the last try; null before one. */
export type EndNews =
  | { readonly kind: "ended"; readonly message: string }
  | { readonly kind: "signed-out" }
  | { readonly kind: "failed" };

/** One way to end sessions. */
export interface EndAction {
  readonly send: () => Promise<EndOutcome>;
  /** What to say once it is done, for the number of sessions it ended. */
  readonly describe: (count: number) => string;
}

/** What the page gives the hook. */
export interface EndSessionsOptions {
  /** Asks for a proof, then calls `again`. */
  readonly ask: (proof: ProofNeeded, again: () => void) => void;
  /** Some sessions ended: the list on screen is out of date. */
  readonly onEnded: () => void;
}

/** @returns the news, whether a try is under way, and the way to start one */
export function useEndSessions({ ask, onEnded }: EndSessionsOptions) {
  const [busy, setBusy] = useState(false);
  const [news, setNews] = useState<EndNews | null>(null);

  const run = async (action: EndAction): Promise<void> => {
    setBusy(true);
    setNews(null);
    const outcome = await action.send();
    setBusy(false);
    switch (outcome.kind) {
      case "proof-needed":
        ask(outcome.proof, () => void run(action));
        return;
      case "ended":
        setNews({ kind: "ended", message: action.describe(outcome.count) });
        onEnded();
        return;
      case "signed-out":
      case "failed":
        setNews(outcome);
        return;
      default: {
        const unhandled: never = outcome;
        return unhandled;
      }
    }
  };

  return { busy, news, run };
}
