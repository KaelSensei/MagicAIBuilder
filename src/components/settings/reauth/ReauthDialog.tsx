"use client";
/**
 * Asks the player to show that the account is theirs before a sensitive action
 * (I-61 slices 3 and 8): their password, or a new Google sign-in for an account
 * that has none; or one of their passkeys, which does as well as either. Mount
 * it when it is asked for.
 *
 * @module components/settings/reauth/ReauthDialog
 */
import { useId, useState, type ReactNode } from "react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input } from "@/components/ui/Input";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import { minutesFrom } from "@/components/settings/retry-after";
import { leaveForGoogle } from "./google-proof";
import { PasskeyProof } from "./PasskeyProof";
import { SecondStepField, useSecondStepCode } from "./SecondStepField";
import {
  requestReauth,
  type AskedProof,
  type ReauthFailure,
} from "./reauth-request";

/** Props of {@link ReauthDialog}. */
export interface ReauthDialogProps {
  /** What the server asks for. */
  readonly proof: AskedProof;
  /** The proof was right: the action can be sent again. */
  readonly onProven: () => void;
  readonly onClose: () => void;
}

/** The question, in the form the account can answer. */
export function ReauthDialog({ proof, onProven, onClose }: ReauthDialogProps) {
  const passkey = proof.passkey ? <PasskeyProof onProven={onProven} /> : null;
  return proof.reason === "password-required" ? (
    <PasswordProof onProven={onProven} onClose={onClose} passkey={passkey} />
  ) : (
    <GoogleProof onClose={onClose} passkey={passkey} />
  );
}

/** What the player may give instead, or nothing. */
interface OtherProof {
  readonly passkey: ReactNode;
}

function PasswordProof({
  onProven,
  onClose,
  passkey,
}: Omit<ReauthDialogProps, "proof"> & OtherProof) {
  const t = useTranslations("settings.reauth");
  const passwordId = useId();
  const failureId = useId();
  const [password, setPassword] = useState("");
  const secondStep = useSecondStepCode();
  const { busy, failure, confirm } = useConfirmedAction(async () => {
    const refusal = await requestReauth(password, secondStep.given);
    secondStep.note(refusal);
    return refusal;
  }, onProven);
  const isWrongPassword = failure?.kind === "wrongPassword";

  return (
    <ConfirmDialog
      open
      tone="primary"
      title={t("title")}
      confirmLabel={busy ? t("password.confirming") : t("password.confirm")}
      busy={busy}
      confirmDisabled={password === ""}
      failure={
        failure && (
          <ErrorLine id={failureId} className="text-sm">
            <FailureText failure={failure} />
          </ErrorLine>
        )
      }
      onConfirm={() => void confirm()}
      onClose={onClose}
    >
      <p>{t("password.body")}</p>
      <div className="space-y-1 pt-1">
        <label
          htmlFor={passwordId}
          className="block font-medium text-[var(--text-primary)]"
        >
          {t("password.label")}
        </label>
        <Input
          id={passwordId}
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          aria-invalid={isWrongPassword}
          aria-describedby={isWrongPassword ? failureId : undefined}
          className="w-full"
        />
      </div>
      <SecondStepField
        step={secondStep}
        failure={failure}
        failureId={failureId}
      />
      {passkey}
    </ConfirmDialog>
  );
}

function GoogleProof({
  onClose,
  passkey,
}: Pick<ReauthDialogProps, "onClose"> & OtherProof) {
  const t = useTranslations("settings.reauth");
  const { data } = useSession();
  const [leaving, setLeaving] = useState(false);
  const [failed, setFailed] = useState(false);

  const leave = () => {
    setFailed(false);
    // Held busy: the next thing the player sees is Google's page.
    setLeaving(true);
    leaveForGoogle().catch(() => {
      setLeaving(false);
      setFailed(true);
    });
  };

  return (
    <ConfirmDialog
      open
      tone="primary"
      title={t("title")}
      confirmLabel={leaving ? t("google.leaving") : t("google.confirm")}
      busy={leaving}
      failure={
        failed && (
          <ErrorLine className="text-sm">{t("google.failed")}</ErrorLine>
        )
      }
      onConfirm={leave}
      onClose={onClose}
    >
      <p className="[overflow-wrap:anywhere]">
        {t("google.body", {
          email: data?.user?.email ?? t("google.sameAddress"),
        })}
      </p>
      {passkey}
    </ConfirmDialog>
  );
}

/** Why the password did not open the way. */
function FailureText({ failure }: { readonly failure: ReauthFailure }) {
  const t = useTranslations("settings.reauth.failure");
  if (failure.kind !== "tooManyAttempts") return t(failure.kind);
  return failure.retryAfterSeconds === null
    ? t("tooManyAttemptsLater")
    : t("tooManyAttempts", { minutes: minutesFrom(failure.retryAfterSeconds) });
}
