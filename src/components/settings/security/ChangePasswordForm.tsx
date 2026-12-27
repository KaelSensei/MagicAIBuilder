"use client";
/**
 * The form that changes the password: the current one, the new one, and
 * whether the other sessions end with it.
 *
 * Every refusal is tied to the field it speaks of, and gives it the keyboard.
 * What was typed goes with the form, which closes once the password changed.
 *
 * @module components/settings/security/ChangePasswordForm
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { RefusablePasswordField } from "@/components/auth/RefusablePasswordField";
import { minutesFrom } from "@/components/settings/retry-after";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import {
  MAX_PASSWORD_CHARACTERS,
  MIN_PASSWORD_CHARACTERS,
} from "@/lib/auth/password-policy";
import {
  refusedField,
  usePasswordChange,
  type PasswordChangeOptions,
  type Refusal,
} from "./usePasswordChange";

/** The numbers in the sentences about a new password. */
const PASSWORD_LENGTHS = {
  min: MIN_PASSWORD_CHARACTERS,
  max: MAX_PASSWORD_CHARACTERS,
} as const;

/** Props of {@link ChangePasswordForm}. */
export interface ChangePasswordFormProps extends PasswordChangeOptions {
  /** Tells password managers which account the password is for. */
  readonly email: string;
  /** Whether no other page is open to the player yet: the text then has no link. */
  readonly isOnlyPage?: boolean;
}

/** The form. It starts empty each time it is mounted. */
export function ChangePasswordForm({
  email,
  isOnlyPage = false,
  ...state
}: ChangePasswordFormProps) {
  const { busy } = state;
  const t = useTranslations("settings.security.password");
  const tAuth = useTranslations("auth.signUp");
  const { form, edit, refusal, submit, currentRef, newRef } =
    usePasswordChange(state);
  const refused = refusal && refusedField(refusal);
  const why = refusal && <RefusalText refusal={refusal} />;

  return (
    <form onSubmit={submit} className="max-w-md space-y-4">
      {/* Password managers save the new password under this name. */}
      <input
        type="text"
        name="username"
        autoComplete="username"
        value={email}
        readOnly
        hidden
      />
      <RefusablePasswordField
        label={t("currentLabel")}
        autoComplete="current-password"
        value={form.currentPassword}
        onChange={(currentPassword) => edit({ currentPassword }, "current")}
        refusal={refused === "current" ? why : null}
        inputRef={currentRef}
        busy={busy}
      />
      <RefusablePasswordField
        label={t("newLabel")}
        autoComplete="new-password"
        hint={tAuth("passwordHint", PASSWORD_LENGTHS)}
        value={form.newPassword}
        onChange={(newPassword) => edit({ newPassword }, "new")}
        refusal={refused === "new" ? why : null}
        inputRef={newRef}
        busy={busy}
      />
      <label
        className={cn(
          "flex items-center gap-2.5 text-[var(--text-primary)]",
          TOUCH_MIN_HEIGHT
        )}
      >
        <input
          type="checkbox"
          checked={form.endOtherSessions}
          onChange={(event) => edit({ endOtherSessions: event.target.checked })}
          className="h-4 w-4 shrink-0 accent-[var(--accent)]"
        />
        <span>{t("endOthers")}</span>
      </label>
      <p>{t.rich("apiKeys", { link: isOnlyPage ? plainText : apiKeysLink })}</p>
      {why && refused === null && (
        <ErrorLine className="text-sm">{why}</ErrorLine>
      )}
      <Button
        type="submit"
        size="md"
        // Not `disabled`: the browser would take the focus off it.
        aria-disabled={busy}
        className={cn(
          TOUCH_MIN_HEIGHT,
          "aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        )}
      >
        {busy ? t("saving") : t("save")}
      </Button>
    </form>
  );
}

function plainText(chunks: ReactNode) {
  return chunks;
}

function apiKeysLink(chunks: ReactNode) {
  return (
    <Link
      href="/settings/api-keys"
      className="text-[var(--accent-text)] underline underline-offset-2"
    >
      {chunks}
    </Link>
  );
}

/** Why the password is still the old one, in words. */
function RefusalText({ refusal }: { readonly refusal: Refusal }) {
  const t = useTranslations("settings.security.password.failure");
  const tAuth = useTranslations("auth.signUp");
  const tProof = useTranslations("settings.reauth.failure");
  switch (refusal.kind) {
    case "length":
      return tAuth("passwordLength", PASSWORD_LENGTHS);
    case "leakedPassword":
      return tAuth("passwordLeaked");
    case "wrongPassword":
    case "signedOut":
      return tProof(refusal.kind);
    case "tooManyAttempts":
      return refusal.retryAfterSeconds === null
        ? tProof("tooManyAttemptsLater")
        : tProof("tooManyAttempts", {
            minutes: minutesFrom(refusal.retryAfterSeconds),
          });
    case "changedMeanwhile":
    case "failed":
      return t(refusal.kind);
    default: {
      const unhandled: never = refusal;
      return unhandled;
    }
  }
}
