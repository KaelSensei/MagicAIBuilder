"use client";
/**
 * The last question before an account is deleted, with its password when it has
 * one. A refused or failed deletion is told in the dialog, which stays open and
 * says whether the account still exists. Once it is gone, this browser forgets
 * it and loads the page that says so.
 *
 * Mount it when it is asked for.
 *
 * @module components/settings/DeleteAccountDialog
 */
import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { Input } from "@/components/ui/Input";
import { useConfirmedAction } from "@/hooks/useConfirmedAction";
import { getPathname } from "@/i18n/navigation";
import { forgetAccountOnThisDevice } from "@/lib/account-deletion/forget-on-this-device";
import {
  requestAccountDeletion,
  type AccountDeletionFailure,
} from "./account-deletion-request";
import { SecondStepField, useSecondStepCode } from "./reauth/SecondStepField";
import { minutesFrom } from "./retry-after";

/** Props of {@link DeleteAccountDialog}. */
export interface DeleteAccountDialogProps {
  readonly accountId: string;
  /** False for an account that signs in with Google only. */
  readonly needsPassword: boolean;
  /** The server now wants a new Google sign-in first. */
  readonly onSignInExpired: () => void;
  readonly onClose: () => void;
  /** Where focus goes on close when the button that asked is gone. */
  readonly returnFocusFallback: () => HTMLElement | null;
}

/** The question before the account is deleted. */
export function DeleteAccountDialog({
  accountId,
  needsPassword,
  onSignInExpired,
  onClose,
  returnFocusFallback,
}: DeleteAccountDialogProps) {
  const t = useTranslations("settings.account.deletion.dialog");
  const locale = useLocale();
  const passwordId = useId();
  const failureId = useId();
  const [password, setPassword] = useState("");
  const [deleted, setDeleted] = useState(false);
  const secondStep = useSecondStepCode();

  const deleteAccount = async () => {
    const failure = await requestAccountDeletion(
      needsPassword ? password : null,
      secondStep.given
    );
    secondStep.note(failure);
    if (failure?.kind === "signInAgain") onSignInExpired();
    if (failure === null) await forgetAccountOnThisDevice(accountId);
    return failure;
  };
  const leave = () => {
    // Held busy until the next page is there: the account cannot be deleted twice.
    setDeleted(true);
    // A full page load, so nothing of the account stays in memory.
    window.location.href = getPathname({ href: "/account-deleted", locale });
  };
  const { busy, failure, confirm } = useConfirmedAction(deleteAccount, leave);
  const working = busy || deleted;
  const isWrongPassword = failure?.kind === "wrongPassword";

  return (
    <ConfirmDialog
      open
      title={t("title")}
      confirmLabel={working ? t("deleting") : t("confirm")}
      busy={working}
      confirmDisabled={needsPassword && password === ""}
      failure={
        failure && (
          <ErrorLine id={failureId} className="text-sm">
            <FailureText failure={failure} />
          </ErrorLine>
        )
      }
      onConfirm={() => void confirm()}
      onClose={onClose}
      returnFocusFallback={returnFocusFallback}
    >
      <p>{t("body")}</p>
      {needsPassword && (
        <div className="space-y-1 pt-1">
          <label
            htmlFor={passwordId}
            className="block font-medium text-[var(--text-primary)]"
          >
            {t("passwordLabel")}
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
      )}
      <SecondStepField
        step={secondStep}
        failure={failure}
        failureId={failureId}
      />
    </ConfirmDialog>
  );
}

/** What went wrong, and whether the account still exists. */
function FailureText({
  failure,
}: {
  readonly failure: AccountDeletionFailure;
}) {
  const t = useTranslations("settings.account.deletion.failure");
  if (failure.kind !== "tooManyAttempts") return t(failure.kind);
  return failure.retryAfterSeconds === null
    ? t("tooManyAttemptsLater")
    : t("tooManyAttempts", { minutes: minutesFrom(failure.retryAfterSeconds) });
}
