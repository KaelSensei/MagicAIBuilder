"use client";
/**
 * Runs a sensitive action, asks for a proof when the server wants one, then
 * runs it again.
 *
 * @module components/settings/reauth/useProofRequest
 */
import { useState, type ReactNode } from "react";
import { ReauthDialog } from "./ReauthDialog";
import type { AskedProof } from "./reauth-request";

/** What a page with a sensitive action uses. */
export interface ProofRequest {
  /** Asks for `proof`, then calls `again` once it was given in this page. */
  readonly ask: (proof: AskedProof, again: () => void) => void;
  /** The question, to render anywhere in the page; null when none is asked. */
  readonly dialog: ReactNode;
}

/** @returns the way to ask, and the dialog to render */
export function useProofRequest(): ProofRequest {
  const [asked, setAsked] = useState<{
    readonly proof: AskedProof;
    readonly again: () => void;
  } | null>(null);

  return {
    ask: (proof, again) => setAsked({ proof, again }),
    dialog: asked && (
      <ReauthDialog
        proof={asked.proof}
        onProven={() => {
          setAsked(null);
          asked.again();
        }}
        onClose={() => setAsked(null)}
      />
    ),
  };
}
