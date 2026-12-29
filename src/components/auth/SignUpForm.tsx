"use client";

import { signIn } from "next-auth/react";
import { Link } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useCallback, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { authPageHref, sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import {
  hasNewPasswordLength,
  MAX_PASSWORD_CHARACTERS,
  MIN_PASSWORD_CHARACTERS,
} from "@/lib/auth/password-policy";
import { afterOfflinePurge } from "@/lib/offline/purge";
import { minutesFrom } from "@/components/settings/retry-after";
import { AuthPageShell } from "./AuthPageShell";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { AuthDivider } from "./AuthDivider";
import { RefusablePasswordField } from "./RefusablePasswordField";
import { requestSignUp, type SignUpFailure } from "./sign-up-request";

/** The numbers in the sentences about a new password. */
const PASSWORD_LENGTHS = {
  min: MIN_PASSWORD_CHARACTERS,
  max: MAX_PASSWORD_CHARACTERS,
} as const;

/** The words for a sign-up that made no account. */
function failureMessage(
  failure: SignUpFailure,
  t: ReturnType<typeof useTranslations<"auth">>
): string {
  switch (failure.kind) {
    case "email-taken":
      return t("signUp.emailTaken");
    case "invalid-input":
      return t("signUp.invalidInput", PASSWORD_LENGTHS);
    case "leaked-password":
      return t("signUp.passwordLeaked");
    case "too-many-attempts":
      return failure.retryAfterSeconds === null
        ? t("signUp.tooManyAttemptsLater")
        : t("signUp.tooManyAttempts", {
            minutes: minutesFrom(failure.retryAfterSeconds),
          });
    case "unavailable":
      return t("signUp.unavailable");
    case "refused":
      return t("signUp.genericError");
    default: {
      const unhandled: never = failure;
      return unhandled;
    }
  }
}

export function SignUpForm() {
  const t = useTranslations("auth");
  const searchParams = useSearchParams();
  const callbackUrl = sanitizeCallbackUrl(searchParams.get("callbackUrl"));
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  /** Why the password was refused, shown under its field. */
  const [passwordRefusal, setPasswordRefusal] = useState<string | null>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const changePassword = useCallback((typed: string) => {
    setPassword(typed);
    setPasswordRefusal(null);
  }, []);

  const refusePassword = useCallback((why: string) => {
    setPasswordRefusal(why);
    passwordRef.current?.focus();
  }, []);

  const handleSubmit = useCallback(
    async (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      setError("");
      setPasswordRefusal(null);
      // Not `minLength`: it counts an emoji twice, and speaks the browser's
      // language instead of the page's.
      if (!hasNewPasswordLength(password)) {
        refusePassword(t("signUp.passwordLength", PASSWORD_LENGTHS));
        return;
      }
      setLoading(true);

      const answer = await requestSignUp({ name, email, password });
      if (answer.kind !== "created") {
        const message = failureMessage(answer, t);
        if (answer.kind === "leaked-password") refusePassword(message);
        else setError(message);
        setLoading(false);
        return;
      }

      // Auto sign-in after successful registration
      const result = await afterOfflinePurge(() =>
        signIn("credentials", {
          email,
          password,
          redirect: false,
          callbackUrl,
        })
      );

      setLoading(false);

      if (result?.error) {
        setError(t("signUp.signInFailed"));
        return;
      }

      globalThis.location.href = callbackUrl;
    },
    [name, email, password, callbackUrl, refusePassword, t]
  );

  const handleGoogle = useCallback(() => {
    void afterOfflinePurge(() => signIn("google", { callbackUrl })).catch(
      () => {
        setError(t("google.failed"));
      }
    );
  }, [callbackUrl, t]);

  return (
    <AuthPageShell subtitle={t("signUp.title")} error={error}>
      <GoogleSignInButton onClick={handleGoogle} />
      <AuthDivider />

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="name"
            className="block text-sm font-medium text-[var(--text-secondary)] mb-1"
          >
            {t("signUp.nameLabel")}
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            className={cn(
              "w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm",
              TOUCH_MIN_HEIGHT
            )}
            placeholder={t("signUp.namePlaceholder")}
          />
        </div>

        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-[var(--text-secondary)] mb-1"
          >
            {t("signUp.emailLabel")}
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={cn(
              "w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm",
              TOUCH_MIN_HEIGHT
            )}
            placeholder={t("signUp.emailPlaceholder")}
          />
        </div>

        <RefusablePasswordField
          id="password"
          label={t("signUp.authInputLabel")}
          autoComplete="new-password"
          hint={t("signUp.passwordHint", PASSWORD_LENGTHS)}
          value={password}
          onChange={changePassword}
          refusal={passwordRefusal}
          inputRef={passwordRef}
          busy={loading}
        />

        <button
          type="submit"
          disabled={loading}
          className={cn(
            "w-full py-2.5 rounded-lg bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--on-accent)] text-sm font-medium transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
            TOUCH_MIN_HEIGHT
          )}
        >
          {loading ? t("signUp.submitting") : t("signUp.submit")}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--text-secondary)]">
        {t("signUp.hasAccount")}{" "}
        <Link
          href={authPageHref("/auth/signin", callbackUrl)}
          className="text-[var(--accent-text)] hover:underline"
        >
          {t("signUp.signInLink")}
        </Link>
      </p>
    </AuthPageShell>
  );
}
