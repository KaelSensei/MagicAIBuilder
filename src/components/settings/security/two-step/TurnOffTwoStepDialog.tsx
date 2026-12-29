"use client";
/**
 * The question before two-step sign-in is turned off, which takes a code or a
 * passkey (I-61 requirement 4.5). Mount it when it is asked for.
 *
 * @module components/settings/security/two-step/TurnOffTwoStepDialog
 */
import { useEffect, useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { isCodeFailure } from "@/components/settings/reauth/reauth-request";
import { CodeField } from "@/components/settings/reauth/SecondStepField";
import { EndOthersBox } from "@/components/settings/security/EndOthersBox";
import { minutesFrom } from "@/components/settings/retry-after";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { usePasskeysHere } from "@/lib/auth/passkeys/browser-passkeys";
import type { TurnOffFailure } from "./two-step-request";
import { useTurnOff, type TurnOffResults } from "./useTurnOff";

/** Props of {@link TurnOffTwoStepDialog}. */
export interface TurnOffTwoStepDialogProps extends TurnOffResults {
  readonly hasPasskey: boolean;
  readonly onClose: () => void;
}

/** Asks for a code, or a passkey, and whether the other sessions go with it. */
export function TurnOffTwoStepDialog({
  hasPasskey,
  onOff,
  onProofNeeded,
  onClose,
}: TurnOffTwoStepDialogProps) {
  const t = useTranslations("settings.security.twoStep.offDialog");
  const failureId = useId();
  const canUsePasskeys = usePasskeysHere();
  const { form, setForm, busy, failure, send } = useTurnOff({
    onOff,
    onProofNeeded,
  });
  const { code, password, endsOthers } = form;
  const isAbout = (field: "code" | "password") =>
    failure !== null && refusedField(failure) === field;

  return (
    <ConfirmDialog
      open
      title={t("title")}
      confirmLabel={busy ? t("working") : t("confirm")}
      busy={busy}
      confirmDisabled={code === "" || password === ""}
      failure={
        failure && (
          <ErrorLine id={failureId} className="text-sm">
            <TurnOffFailureText failure={failure} />
          </ErrorLine>
        )
      }
      onConfirm={() => void send("code")}
      onClose={onClose}
    >
      <p>{t("body")}</p>
      <CodeField
        value={code}
        onChange={(typed) => setForm({ ...form, code: typed })}
        failureId={isAbout("code") ? failureId : undefined}
      />
      {password !== undefined && (
        <CurrentPassword
          value={password}
          onChange={(typed) => setForm({ ...form, password: typed })}
          failureId={isAbout("password") ? failureId : undefined}
        />
      )}
      <EndOthersBox
        label={t("endOthers")}
        checked={endsOthers}
        onChange={(ends) => setForm({ ...form, endsOthers: ends })}
      />
      {hasPasskey && canUsePasskeys && (
        <Button
          variant="secondary"
          aria-disabled={busy}
          onClick={() => void send("passkey")}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("passkey")}
        </Button>
      )}
    </ConfirmDialog>
  );
}

function refusedField(failure: TurnOffFailure): "code" | "password" | null {
  if (isCodeFailure(failure.kind)) return "code";
  return failure.kind === "wrongPassword" || failure.kind === "passwordRequired"
    ? "password"
    : null;
}

interface CurrentPasswordProps {
  readonly value: string;
  readonly onChange: (password: string) => void;
  readonly failureId: string | undefined;
}

/** The password, once it is wanted. It takes the keyboard when it is asked for or refused. */
function CurrentPassword({ value, onChange, failureId }: CurrentPasswordProps) {
  const t = useTranslations("settings.security.twoStep.offDialog");
  const id = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (failureId) inputRef.current?.focus();
  }, [failureId]);

  return (
    <div className="space-y-1">
      <label
        htmlFor={id}
        className="block font-medium text-[var(--text-primary)]"
      >
        {t("passwordLabel")}
      </label>
      <Input
        ref={inputRef}
        id={id}
        type="password"
        autoComplete="current-password"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={failureId !== undefined}
        aria-describedby={failureId}
        className="w-full"
      />
    </div>
  );
}

/** Why two-step sign-in is still on, in words. */
function TurnOffFailureText({ failure }: { readonly failure: TurnOffFailure }) {
  const t = useTranslations("settings.security.twoStep");
  const tProof = useTranslations("settings.reauth");
  switch (failure.kind) {
    case "wrongPassword":
    case "codeRequired":
    case "wrongCode":
    case "codesUnavailable":
    case "signedOut":
      return tProof(`failure.${failure.kind}`);
    case "tooManyAttempts":
      return failure.retryAfterSeconds === null
        ? tProof("failure.tooManyAttemptsLater")
        : tProof("failure.tooManyAttempts", {
            minutes: minutesFrom(failure.retryAfterSeconds),
          });
    case "givenUp":
    case "passkeyRefused":
      return tProof(
        failure.kind === "givenUp" ? "passkey.givenUp" : "passkey.failed"
      );
    case "passwordRequired":
      return t("offDialog.passwordRequired");
    case "notOn":
      return t("failure.not-on");
    case "proofNeeded":
    case "failed":
      return t("failure.failed");
    default: {
      const unhandled: never = failure;
      return unhandled;
    }
  }
}
