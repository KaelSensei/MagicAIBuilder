"use client";
/**
 * Signs a visitor in with a passkey, from the button or from the browser's
 * autofill in the address field (I-61 requirement 3.2).
 *
 * @module components/auth/usePasskeySignIn
 */
import { signIn } from "next-auth/react";
import { useCallback, useEffect, useState } from "react";
import {
  askPasskey,
  offerPasskeys,
  readRequestOptions,
  usePasskeysHere,
} from "@/lib/auth/passkeys/browser-passkeys";
import { afterOfflinePurge } from "@/lib/offline/purge";

const readOptions = () => readRequestOptions("/api/auth/passkey/options");

/** A challenge lasts five minutes: the offer takes a new one before that. */
const RENEW_OFFER_MS = 4 * 60_000;

/** What the form gives the hook. */
export interface PasskeySignInOptions {
  /** Where to go once signed in. Already checked (`sanitizeCallbackUrl`). */
  readonly callbackUrl: string;
  /** A try starts: the last error is out of date. */
  readonly onStart: () => void;
  /** The passkey did not open the site. Not called when the player gave up. */
  readonly onRefused: () => void;
}

/** What the form shows of it. */
export interface PasskeySignIn {
  /** Whether this browser can use a passkey on this address. */
  readonly isOffered: boolean;
  readonly busy: boolean;
  /** Opens the browser's own question. */
  readonly start: () => Promise<void>;
}

/** @returns the button's state; the autofill runs by itself while the form is on screen */
export function usePasskeySignIn({
  callbackUrl,
  onStart,
  onRefused,
}: PasskeySignInOptions): PasskeySignIn {
  const isOffered = usePasskeysHere();
  const [busy, setBusy] = useState(false);

  const show = useCallback(
    async (answer: unknown) => {
      const result = await afterOfflinePurge(() =>
        signIn("passkey", {
          assertion: JSON.stringify(answer),
          redirect: false,
          callbackUrl,
        })
      ).catch(() => null);
      if (result && !result.error) {
        // Busy until the next page is there.
        globalThis.location.href = callbackUrl;
        return;
      }
      setBusy(false);
      onRefused();
    },
    [callbackUrl, onRefused]
  );

  useEffect(() => {
    if (!isOffered || busy) return;
    let offer = new AbortController();
    const renew = async () => {
      offer.abort();
      offer = new AbortController();
      const answer = await offerPasskeys(readOptions, offer.signal);
      if (answer === null) return;
      setBusy(true);
      onStart();
      await show(answer);
    };
    void renew();
    const timer = setInterval(() => void renew(), RENEW_OFFER_MS);
    return () => {
      clearInterval(timer);
      // At once, so that it cannot close the question the button opens next.
      offer.abort();
    };
  }, [isOffered, busy, onStart, show]);

  const start = async () => {
    setBusy(true);
    onStart();
    const options = await readOptions();
    const outcome = options
      ? await askPasskey(options)
      : ({ kind: "failed" } as const);
    if (outcome.kind === "answered") return show(outcome.answer);
    setBusy(false);
    if (outcome.kind !== "given-up") onRefused();
  };

  return { isOffered, busy, start };
}
