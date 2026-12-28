"use client";
/**
 * The code of a player's second step, where a form already asks for their
 * password: it appears once the server says that two-step sign-in is on (I-61
 * requirement 2.2).
 *
 * @module components/settings/reauth/SecondStepField
 */
import { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { isCodeFailure } from "./reauth-request";

/** Props of {@link CodeField}. */
export interface CodeFieldProps {
  readonly value: string;
  readonly onChange: (code: string) => void;
  /** The line that says why a code is wanted, while it is on screen. */
  readonly failureId: string | undefined;
}

/** The field. It takes the keyboard each time a code is asked for or refused. */
export function CodeField({ value, onChange, failureId }: CodeFieldProps) {
  const t = useTranslations("settings.reauth.code");
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (failureId) inputRef.current?.focus();
  }, [failureId]);

  return (
    <div className="space-y-1 pt-1">
      <label
        htmlFor={id}
        className="block font-medium text-[var(--text-primary)]"
      >
        {t("label")}
      </label>
      <Input
        ref={inputRef}
        id={id}
        autoComplete="one-time-code"
        autoCapitalize="characters"
        spellCheck={false}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={failureId !== undefined}
        aria-describedby={failureId}
        className="w-full"
      />
    </div>
  );
}

/** What a form keeps of the second step. */
export interface SecondStepCode {
  /** Whether the server asked for a code since the form opened. */
  readonly isAsked: boolean;
  readonly code: string;
  readonly setCode: (code: string) => void;
  /** What to send: nothing until a code was asked for. */
  readonly given: string | undefined;
  /** Reads an answer: from the first one that wants a code, the field stays. */
  readonly note: (failure: { readonly kind: string } | null) => void;
}

/** @returns the code of a form that may need one */
export function useSecondStepCode(): SecondStepCode {
  const [isAsked, setIsAsked] = useState(false);
  const [code, setCode] = useState("");
  const note = (failure: { readonly kind: string } | null) => {
    if (failure !== null && isCodeFailure(failure.kind)) setIsAsked(true);
  };
  return { isAsked, code, setCode, given: isAsked ? code : undefined, note };
}

/** Props of {@link SecondStepField}. */
export interface SecondStepFieldProps {
  readonly step: SecondStepCode;
  /** Why the form was last refused, or null. */
  readonly failure: { readonly kind: string } | null;
  /** The line that says so. */
  readonly failureId: string;
}

/** The field of a form that may need a code; nothing until one was asked for. */
export function SecondStepField({
  step,
  failure,
  failureId,
}: SecondStepFieldProps) {
  if (!step.isAsked) return null;
  const isAboutCode = failure !== null && isCodeFailure(failure.kind);
  return (
    <CodeField
      value={step.code}
      onChange={step.setCode}
      failureId={isAboutCode ? failureId : undefined}
    />
  );
}
