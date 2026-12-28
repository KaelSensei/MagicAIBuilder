"use client";
/**
 * What the change of password form holds, and what sending it does. A refusal
 * gives the keyboard to the field it speaks of.
 *
 * @module components/settings/security/usePasswordChange
 */
import { useRef, useState, type SyntheticEvent } from "react";
import { useSecondStepCode } from "@/components/settings/reauth/SecondStepField";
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

/** Whether a refusal speaks of the current password, of the new one, or of neither. The code's field follows its own. */
export function refusedField(refusal: Refusal): "current" | "new" | null {
  switch (refusal.kind) {
    case "wrongPassword":
      return "current";
    case "length":
    case "leakedPassword":
      return "new";
    default:
      return null;
  }
}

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
  const secondStep = useSecondStepCode();

  const refuse = (why: Refusal) => {
    setRefusal(why);
    const field = refusedField(why);
    if (field === "new") newRef.current?.focus();
    if (field === "current") currentRef.current?.focus();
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
    const answer = await requestPasswordChange({
      ...form,
      code: secondStep.given,
    });
    onBusy(false);
    if (answer.kind === "changed") {
      onDone({ endedOthers: form.endOtherSessions, ended: answer.ended });
    } else {
      secondStep.note(answer);
      refuse(answer);
    }
  };

  /** Notes what was typed. A refusal of that very field no longer holds. */
  const edit = (
    change: Partial<PasswordChangeForm>,
    field?: ReturnType<typeof refusedField>
  ) => {
    setForm({ ...form, ...change });
    if (field && refusal && refusedField(refusal) === field) setRefusal(null);
  };

  return { form, edit, refusal, submit, currentRef, newRef, secondStep };
}
