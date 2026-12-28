"use client";
/**
 * Sends the code of the second step of a sign-in, and keeps why it was refused.
 *
 * @module components/auth/useSecondStep
 */
import { useRef, useState, type SyntheticEvent } from "react";
import { signIn } from "next-auth/react";
import {
  SECOND_STEP_PROVIDER,
  secondStepRefusalIn,
  type SecondStepRefusal,
} from "@/lib/auth/two-step/second-step-page";
import { afterOfflinePurge } from "@/lib/offline/purge";

/** What the page of the second step is given. */
export interface SecondStepOptions {
  /** Where the player was going, already sanitised. */
  readonly callbackUrl: string;
  /** False while the server cannot check the codes of an app. */
  readonly canCheckApps: boolean;
}

/** @returns the form's state; a right code loads the page the player was going to */
export function useSecondStep({
  callbackUrl,
  canCheckApps,
}: SecondStepOptions) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [usesApp, setUsesApp] = useState(canCheckApps);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [refusal, setRefusal] = useState<SecondStepRefusal | "failed" | null>(
    canCheckApps ? null : "codes-unavailable"
  );

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setRefusal(null);
    const result = await afterOfflinePurge(() =>
      signIn(SECOND_STEP_PROVIDER, { code, redirect: false, callbackUrl })
    ).catch(() => null);
    if (result && !result.error) {
      // Held busy: the next thing the player sees is their page.
      globalThis.location.href = callbackUrl;
      return;
    }
    setBusy(false);
    setRefusal(secondStepRefusalIn(result?.code) ?? "failed");
    inputRef.current?.focus();
  };

  /** Between the code of the app and a recovery code. */
  const switchKind = () => {
    setUsesApp(!usesApp);
    setCode("");
    setRefusal(null);
    inputRef.current?.focus();
  };

  return {
    inputRef,
    usesApp,
    code,
    setCode,
    busy,
    refusal,
    submit,
    switchKind,
  };
}
