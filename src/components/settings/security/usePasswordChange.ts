"use client";
/**
 * What the change of password form holds, and what sending it does. A refusal
 * gives the keyboard to the field it speaks of.
 *
 * @module components/settings/security/usePasswordChange
 */
import { useRef, useState, type SyntheticEvent } from "react";
import { hasNewPasswordLength } from "@/lib/auth/password-policy";
import {
  requestPasswordChange,
  type PasswordChangeFailure,
  type PasswordChangeForm,
} from "./password-request";

/** A change that went through. */
export interface ChangeDone {
  /** Whether the player asked to end the other sessions. */
  readonly endedOthers: boolean;
  /** How many ended. */
  readonly ended: number;
}

/** Why nothing changed: the length of the new password, or the server's answer. */
export type Refusal = { readonly kind: "length" } | PasswordChangeFailure;

/** What the section gives the form. */
export interface PasswordChangeOptions {
  readonly busy: boolean;
  readonly onBusy: (busy: boolean) => void;
  readonly onDone: (change: ChangeDone) => void;
}

/** @returns what the form holds, why it was refused, and the way to send it */
export function usePasswordChange({
  busy,
  onBusy,
  onDone,
}: PasswordChangeOptions) {
  const currentRef = useRef<HTMLInputElement>(null);
  const newRef = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState<PasswordChangeForm>({
    currentPassword: "",
    newPassword: "",
    endOtherSessions: true,
  });
  const [refusal, setRefusal] = useState<Refusal | null>(null);

  const refuse = (why: Refusal) => {
    setRefusal(why);
    if (why.kind === "length") newRef.current?.focus();
    if (why.kind === "wrongPassword") currentRef.current?.focus();
  };

  const submit = async (event: SyntheticEvent) => {
    event.preventDefault();
    if (busy) return;
    setRefusal(null);
    // Checked before it is sent: a slip costs no password attempt.
    if (!hasNewPasswordLength(form.newPassword)) {
      refuse({ kind: "length" });
      return;
    }
    onBusy(true);
    const answer = await requestPasswordChange(form);
    onBusy(false);
    if (answer.kind === "changed") {
      onDone({ endedOthers: form.endOtherSessions, ended: answer.ended });
    } else {
      refuse(answer);
    }
  };

  /** Notes what was typed. A refusal of that very field no longer holds. */
  const edit = (
    change: Partial<PasswordChangeForm>,
    field?: Refusal["kind"]
  ) => {
    setForm({ ...form, ...change });
    if (refusal?.kind === field) setRefusal(null);
  };

  return { form, edit, refusal, submit, currentRef, newRef };
}
