"use client";
/**
 * The one page open to a player who signed in with a leaked password (I-61
 * requirement 5.4): why, the form that changes it, and the way on. They can also
 * sign out, so nobody is held here.
 *
 * @module components/auth/LeakedPasswordChange
 */
import { useEffect, useRef, useState } from "react";
import { getSession, signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { ChangePasswordForm } from "@/components/settings/security/ChangePasswordForm";
import type { ChangeDone } from "@/components/settings/security/usePasswordChange";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { afterOfflinePurge } from "@/lib/offline/purge";
import { AuthPageShell } from "./AuthPageShell";

/** Props of {@link LeakedPasswordChange}. */
export interface LeakedPasswordChangeProps {
  /** The account's address, for password managers. */
  readonly email: string;
  /** False once the password is another one: only the way on is left. */
  readonly isDue: boolean;
  /** Where the player was going, already sanitised. */
  readonly callbackUrl: string;
}

/** The page's content. */
export function LeakedPasswordChange({
  email,
  isDue,
  callbackUrl,
}: LeakedPasswordChangeProps) {
  const t = useTranslations("auth");
  const [busy, setBusy] = useState(false);
  const [change, setChange] = useState<ChangeDone | null>(null);

  if (!isDue || change) {
    return (
      <AuthPageShell subtitle={t("changePassword.doneTitle")}>
        <WayOn change={change} callbackUrl={callbackUrl} />
      </AuthPageShell>
    );
  }
  return (
    <AuthPageShell subtitle={t("changePassword.title")}>
      <p className="text-sm text-[var(--text-primary)]">
        {t("changePassword.why")}
      </p>
      <div className="text-sm text-[var(--text-secondary)]">
        <ChangePasswordForm
          email={email}
          isOnlyPage
          busy={busy}
          onBusy={setBusy}
          onDone={setChange}
        />
      </div>
      <Button
        variant="ghost"
        onClick={() =>
          void afterOfflinePurge(() => signOut({ callbackUrl: "/auth/signin" }))
        }
        className={TOUCH_MIN_HEIGHT}
      >
        {t("userMenu.signOut")}
      </Button>
    </AuthPageShell>
  );
}

/** What was done, and the button that leaves the page. */
function WayOn({
  change,
  callbackUrl,
}: {
  /** Null when the password was changed before the page opened. */
  readonly change: ChangeDone | null;
  readonly callbackUrl: string;
}) {
  const t = useTranslations("auth.changePassword");
  const tPassword = useTranslations("settings.security.password");
  const messageRef = useRef<HTMLParagraphElement>(null);
  const [leaving, setLeaving] = useState(false);

  // The form went, with the button that was pressed.
  useEffect(() => messageRef.current?.focus(), []);

  const messageOf = (done: ChangeDone | null) => {
    if (done === null) return t("changedBefore");
    return done.endedOthers
      ? tPassword("changedAndEnded", { count: done.ended })
      : tPassword("changed");
  };

  const goOn = async () => {
    setLeaving(true);
    // Has the cookie issued again without its limit, which the middleware
    // reads. Never rejects; if it fails, the player comes back here and retries.
    await getSession();
    globalThis.location.assign(callbackUrl);
  };

  return (
    <div className="space-y-4">
      <p
        ref={messageRef}
        tabIndex={-1}
        className="text-sm text-[var(--text-primary)]"
      >
        {messageOf(change)}
      </p>
      <Button
        size="md"
        aria-disabled={leaving}
        onClick={() => {
          if (!leaving) void goOn();
        }}
        className={TOUCH_MIN_HEIGHT}
      >
        {t("continue")}
      </Button>
    </div>
  );
}
