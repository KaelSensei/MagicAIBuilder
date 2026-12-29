"use client";

import { signIn } from "next-auth/react";
import { getPathname, Link } from "@/i18n/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { useSearchParams } from "next/navigation";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { authPageHref, sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import { OTHER_GOOGLE_ACCOUNT } from "@/lib/auth/google-link/link-outcome";
import {
  leadsToSecondStep,
  TWO_STEP_PATH,
} from "@/lib/auth/two-step/second-step-page";
import { afterOfflinePurge } from "@/lib/offline/purge";
import { AuthPageShell } from "./AuthPageShell";
import { GoogleSignInButton } from "./GoogleSignInButton";
import { AuthDivider } from "./AuthDivider";
import { PasskeySignInButton } from "./PasskeySignInButton";
import { PasswordField } from "./PasswordField";

/**
 * The words for the `?error=` code Auth.js sends a refused sign-in back with
 * (https://authjs.dev/reference/core/errors, read in @auth/core 0.41.3,
 * 2026-12-26), and for the site's own. The code itself is never shown: it means nothing to a player,
 * and the address can hold any text.
 */
function refusedSignInMessage(
  code: string,
  t: ReturnType<typeof useTranslations<"auth">>
): string {
  switch (code) {
    case "OAuthAccountNotLinked":
      return t("signIn.oauthAccountNotLinked");
    case OTHER_GOOGLE_ACCOUNT:
      return t("signIn.otherGoogleAccount");
    case "AccessDenied":
      return t("signIn.accessDenied");
    case "CredentialsSignin":
      return t("signIn.invalidCredentials");
    default:
      return t("signIn.failed");
  }
}

export function SignInForm() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const searchParams = useSearchParams();
  const callbackUrl = sanitizeCallbackUrl(searchParams.get("callbackUrl"));
  const errorParam = searchParams.get("error");

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    errorParam ? refusedSignInMessage(errorParam, t) : ""
  );
  const [loading, setLoading] = useState(false);

  const handleCredentials = useCallback(
    async (e: React.SyntheticEvent<HTMLFormElement>) => {
      e.preventDefault();
      setError("");
      setLoading(true);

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
        setError(t("signIn.invalidCredentials"));
        return;
      }

      // The password is right, but no session is open: a code comes first.
      globalThis.location.href = leadsToSecondStep(result?.url)
        ? getPathname({
            href: authPageHref(TWO_STEP_PATH, callbackUrl),
            locale,
          })
        : callbackUrl;
    },
    [email, password, callbackUrl, locale, t]
  );

  const clearError = useCallback(() => setError(""), []);
  const refusePasskey = useCallback(() => setError(t("passkey.refused")), [t]);

  const handleGoogle = useCallback(() => {
    void afterOfflinePurge(() => signIn("google", { callbackUrl })).catch(
      () => {
        setError(t("google.failed"));
      }
    );
  }, [callbackUrl, t]);

  return (
    <AuthPageShell subtitle={t("signIn.title")} error={error}>
      <GoogleSignInButton onClick={handleGoogle} />
      <PasskeySignInButton
        callbackUrl={callbackUrl}
        onStart={clearError}
        onRefused={refusePasskey}
      />
      <AuthDivider />

      <form onSubmit={handleCredentials} className="space-y-4">
        <div>
          <label
            htmlFor="email"
            className="block text-sm font-medium text-[var(--text-secondary)] mb-1"
          >
            {t("signIn.emailLabel")}
          </label>
          <input
            id="email"
            type="email"
            // The last word lets the browser offer a passkey here.
            autoComplete="username webauthn"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className={cn(
              "w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--text-primary)] text-sm",
              TOUCH_MIN_HEIGHT
            )}
            placeholder={t("signIn.emailPlaceholder")}
          />
        </div>

        <PasswordField
          id="password"
          label={t("signIn.authInputLabel")}
          autoComplete="current-password"
          value={password}
          onChange={setPassword}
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
          {loading ? t("signIn.submitting") : t("signIn.submit")}
        </button>
      </form>

      <p className="text-center text-sm text-[var(--text-secondary)]">
        {t("signIn.noAccount")}{" "}
        <Link
          href={authPageHref("/auth/signup", callbackUrl)}
          className="text-[var(--accent-text)] underline"
        >
          {t("signIn.signUpLink")}
        </Link>
      </p>
    </AuthPageShell>
  );
}
