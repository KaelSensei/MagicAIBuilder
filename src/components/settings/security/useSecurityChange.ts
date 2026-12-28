"use client";
/**
 * Runs one change from Settings → Security and keeps what to tell the player:
 * under way, done, or refused and why. It asks for a proof when the server
 * wants one, then tries again.
 *
 * @module components/settings/security/useSecurityChange
 */
import { useState } from "react";
import type { AskedProof } from "@/components/settings/reauth/reauth-request";

/** What came of a change. `Why` names the refusals it can meet. */
export type ChangeOutcome<Done, Why extends string> =
  | { readonly kind: "done"; readonly done: Done }
  /** Nothing was changed: the owner must first show that they are there. */
  | { readonly kind: "proof-needed"; readonly proof: AskedProof }
  | { readonly kind: "refused"; readonly why: Why }
  /** The player gave up: there is nothing to say. */
  | { readonly kind: "given-up" };

/** What the section shows of the last try; null before one. */
export type ChangeNews<Why extends string> =
  | { readonly kind: "done"; readonly message: string }
  | { readonly kind: "refused"; readonly why: Why };

/** One change. */
export interface SecurityChange<Done, Why extends string> {
  /** It must not reject. */
  readonly send: () => Promise<ChangeOutcome<Done, Why>>;
  /** What to say once it is done. */
  readonly describe: (done: Done) => string;
  /** Runs before the list is read again, such as to move the focus. */
  readonly onDone?: () => void;
}

/** What the section gives the hook. */
export interface SecurityChangeOptions {
  /** Asks for a proof, then calls `again`. */
  readonly ask: (proof: AskedProof, again: () => void) => void;
  /** Something changed: the list on screen is out of date. */
  readonly onChanged: () => void;
}

/** @returns the news, whether a try is under way, and the ways to start one or to say a refusal known beforehand */
export function useSecurityChange<Why extends string>({
  ask,
  onChanged,
}: SecurityChangeOptions) {
  const [busy, setBusy] = useState(false);
  const [news, setNews] = useState<ChangeNews<Why> | null>(null);

  const run = async <Done>(
    change: SecurityChange<Done, Why>
  ): Promise<void> => {
    setBusy(true);
    setNews(null);
    const outcome = await change.send();
    setBusy(false);
    switch (outcome.kind) {
      case "proof-needed":
        ask(outcome.proof, () => void run(change));
        return;
      case "done":
        setNews({ kind: "done", message: change.describe(outcome.done) });
        change.onDone?.();
        onChanged();
        return;
      case "refused":
        setNews(outcome);
        return;
      case "given-up":
        return;
      default: {
        const unhandled: never = outcome;
        return unhandled;
      }
    }
  };

  const refuse = (why: Why) => setNews({ kind: "refused", why });
  return { busy, news, run, refuse };
}
