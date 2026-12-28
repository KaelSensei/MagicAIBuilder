"use client";
/**
 * "Sign in with a passkey", under the Google button of the sign-in page. A
 * browser without passkeys does not see it.
 *
 * @module components/auth/PasskeySignInButton
 */
import { KeyRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import {
  usePasskeySignIn,
  type PasskeySignInOptions,
} from "./usePasskeySignIn";

/** The button, and the autofill that goes with it. */
export function PasskeySignInButton(options: PasskeySignInOptions) {
  const t = useTranslations("auth.passkey");
  const { isOffered, busy, start } = usePasskeySignIn(options);
  if (!isOffered) return null;

  return (
    <button
      type="button"
      // Not `disabled`: the browser would take the focus off it.
      aria-disabled={busy}
      onClick={() => {
        if (!busy) void start();
      }}
      className={cn(
        "flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--line)] px-4 py-2.5 text-sm font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--surface-hover)] aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
        TOUCH_MIN_HEIGHT
      )}
    >
      <KeyRound className="h-4 w-4 shrink-0" aria-hidden="true" />
      {busy ? t("signingIn") : t("signIn")}
    </button>
  );
}
