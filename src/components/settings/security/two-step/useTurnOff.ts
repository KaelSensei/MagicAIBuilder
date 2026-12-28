"use client";
/**
 * What the question before two-step sign-in is turned off holds, and what
 * sending it does.
 *
 * @module components/settings/security/two-step/useTurnOff
 */
import { useState } from "react";
import type { AskedProof } from "@/components/settings/reauth/reauth-request";
import {
  turnOffWithCode,
  turnOffWithPasskey,
  type TurnOffFailure,
} from "./two-step-request";

/** What the page does once the question is answered. */
export interface TurnOffResults {
  /** It is off: whether the other sessions went too, and how many. */
  readonly onOff: (endedOthers: boolean, count: number) => void;
  /** The account must first show who is there, with Google. */
  readonly onProofNeeded: (proof: AskedProof) => void;
}

interface TurnOffForm {
  readonly code: string;
  /** Undefined until the server asks for it: most players proved who they are a moment ago. */
  readonly password?: string;
  readonly endsOthers: boolean;
}

/** @returns what was typed, why it was refused, and the way to send it */
export function useTurnOff({ onOff, onProofNeeded }: TurnOffResults) {
  const [form, setForm] = useState<TurnOffForm>({ code: "", endsOthers: true });
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<TurnOffFailure | null>(null);

  const send = async (proof: "code" | "passkey") => {
    if (busy) return;
    setBusy(true);
    setFailure(null);
    const { code, password, endsOthers } = form;
    const answer = await (proof === "code"
      ? turnOffWithCode({ code, password }, endsOthers)
      : turnOffWithPasskey(endsOthers));
    setBusy(false);
    if (answer.kind === "off") return onOff(endsOthers, answer.ended);
    if (answer.kind === "proofNeeded") return onProofNeeded(answer.proof);
    if (answer.kind === "passwordRequired") setForm({ ...form, password: "" });
    setFailure(answer);
  };
  return { form, setForm, busy, failure, send };
}
