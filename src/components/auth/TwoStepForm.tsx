"use client";
/**
 * The second step of a sign-in: the code of the player's app, or a recovery
 * code. No session is open yet (I-61 requirement 4.4).
 *
 * @module components/auth/TwoStepForm
 */
import { useId } from "react";
import { useTranslations } from "next-intl";
import { Input } from "@/components/ui/Input";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";
import { authPageHref } from "@/lib/auth/callback-url";
import { AuthPageShell } from "./AuthPageShell";
import { useSecondStep, type SecondStepOptions } from "./useSecondStep";

const LINK = cn(
  "inline-flex items-center text-[var(--accent-text)] underline underline-offset-2",
  TOUCH_MIN_HEIGHT
);

/** The page, or the way back once the sign-in that waited is over. */
export function TwoStepForm(options: SecondStepOptions) {
  const t = useTranslations("auth.twoStep");
  const step = useSecondStep(options);
  const { refusal, usesApp } = step;
  const signInAgain = authPageHref("/auth/signin", options.callbackUrl);

  return (
    <AuthPageShell
      subtitle={t("title")}
      error={refusal === null ? undefined : t(`failure.${refusal}`)}
    >
      {refusal === "expired" ? (
        <p className="text-center text-sm">
          <Link href={signInAgain} className={LINK}>
            {t("startAgain")}
          </Link>
        </p>
      ) : (
        <>
          <CodeForm step={step} />
          <div className="space-y-1 text-sm text-[var(--text-secondary)]">
            {options.canCheckApps && (
              <button type="button" onClick={step.switchKind} className={LINK}>
                {usesApp ? t("useRecovery") : t("useApp")}
              </button>
            )}
            <p>
              {t("otherWayHint")}{" "}
              <Link href={signInAgain} className={LINK}>
                {t("otherWay")}
              </Link>
            </p>
          </div>
        </>
      )}
    </AuthPageShell>
  );
}

function CodeForm({
  step,
}: {
  readonly step: ReturnType<typeof useSecondStep>;
}) {
  const t = useTranslations("auth.twoStep");
  const inputId = useId();
  const { usesApp, busy } = step;
  return (
    <form onSubmit={step.submit} className="space-y-4">
      <p className="text-sm text-[var(--text-secondary)]">
        {usesApp ? t("explain") : t("recoveryExplain")}
      </p>
      <div>
        <label
          htmlFor={inputId}
          className="mb-1 block text-sm font-medium text-[var(--text-secondary)]"
        >
          {usesApp ? t("codeLabel") : t("recoveryLabel")}
        </label>
        <Input
          ref={step.inputRef}
          id={inputId}
          required
          inputMode={usesApp ? "numeric" : "text"}
          autoComplete={usesApp ? "one-time-code" : "off"}
          autoCapitalize="characters"
          spellCheck={false}
          value={step.code}
          onChange={(event) => step.setCode(event.target.value)}
          aria-invalid={step.refusal === "wrong-code"}
          className={cn("w-full", TOUCH_MIN_HEIGHT)}
        />
      </div>
      <button
        type="submit"
        // Not `disabled`: the browser would take the focus off it.
        aria-disabled={busy}
        className={cn(
          "w-full rounded-lg bg-[var(--accent)] py-2.5 text-sm font-medium text-[var(--on-accent)] transition-colors hover:bg-[var(--accent-hover)] aria-disabled:cursor-not-allowed aria-disabled:opacity-50",
          TOUCH_MIN_HEIGHT
        )}
      >
        {busy ? t("submitting") : t("submit")}
      </button>
    </form>
  );
}
