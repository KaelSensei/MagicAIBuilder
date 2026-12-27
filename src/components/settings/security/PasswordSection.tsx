"use client";
/**
 * "Password" on Settings → Security: the player changes it with the current one
 * and may end their other sessions (I-61 requirements 1.8 and 5.6). An account
 * that signs in with Google only is told that it has none.
 *
 * @module components/settings/security/PasswordSection
 */
import { useId, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { ChangePasswordForm } from "./ChangePasswordForm";
import { ACCOUNT_SECURITY_KEY } from "./security-request";
import type { ChangeDone } from "./usePasswordChange";

/** Props of {@link PasswordSection}. */
export interface PasswordSectionProps {
  /** False for an account that signs in with Google only. */
  readonly hasPassword: boolean;
  /** The account's address, for password managers. */
  readonly email: string;
}

/** The section, inside the page's `<main>`. */
export function PasswordSection({ hasPassword, email }: PasswordSectionProps) {
  const t = useTranslations("settings.security.password");
  const queryClient = useQueryClient();
  const headingRef = useRef<HTMLHeadingElement>(null);
  const formId = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<ChangeDone | null>(null);

  const finish = (change: ChangeDone) => {
    setDone(change);
    setOpen(false);
    // The form goes, with the button that was pressed.
    headingRef.current?.focus();
    // The list and the log below are out of date.
    void queryClient.invalidateQueries({ queryKey: ACCOUNT_SECURITY_KEY });
  };

  return (
    <section
      aria-labelledby="password-heading"
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        ref={headingRef}
        id="password-heading"
        tabIndex={-1}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p>{hasPassword ? t("explain") : t("none")}</p>
      <output className="block text-[var(--text-primary)] empty:hidden">
        {done &&
          (done.endedOthers
            ? t("changedAndEnded", { count: done.ended })
            : t("changed"))}
      </output>
      {hasPassword && (
        <Button
          variant="secondary"
          size="md"
          aria-expanded={open}
          aria-controls={formId}
          aria-disabled={busy}
          onClick={() => {
            if (busy) return;
            setDone(null);
            setOpen(!open);
          }}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("change")}
          <ChevronDown
            aria-hidden="true"
            className={cn("ml-1 h-4 w-4", open && "rotate-180")}
          />
        </Button>
      )}
      <div id={formId}>
        {open && (
          <ChangePasswordForm
            email={email}
            busy={busy}
            onBusy={setBusy}
            onDone={finish}
          />
        )}
      </div>
    </section>
  );
}
