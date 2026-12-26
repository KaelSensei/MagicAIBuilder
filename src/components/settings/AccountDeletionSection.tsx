"use client";
/**
 * "Delete my account" on Settings → Account: what goes, what stays, the way to
 * a copy first, and the button that opens the confirmation (I-38 requirement
 * 6.1, slice 5).
 *
 * An account without a password shows that it is its owner's by a fresh Google
 * sign-in (I-61 requirement 2.2), which this section starts. The server checks
 * all of it again (`DELETE /api/user/profile`).
 *
 * @module components/settings/AccountDeletionSection
 */
import { useCallback, useRef, useState } from "react";
import { signIn } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Trash2 } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { StatusIcon, STATUS_TEXT_CLASS } from "@/components/ui/StatusIcon";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import type { OwnershipProof } from "@/lib/account-deletion/delete-account";
import { afterOfflinePurge } from "@/lib/offline/purge";
import { DOWNLOAD_BUTTON_ID } from "./AccountDataSection";
import { DeleteAccountDialog } from "./DeleteAccountDialog";

/** Props of {@link AccountDeletionSection}. */
export interface AccountDeletionSectionProps {
  readonly accountId: string;
  /** The account's address, which its owner signs in with. */
  readonly email: string;
  /** What the owner must do before the deletion, as the page was served. */
  readonly proof: OwnershipProof;
}

/** The section, inside the account page's `<main>`. */
export function AccountDeletionSection({
  accountId,
  email,
  proof,
}: AccountDeletionSectionProps) {
  const t = useTranslations("settings.account.deletion");
  const [asking, setAsking] = useState(false);
  const [expired, setExpired] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  // When the sign-in expired meanwhile, the button that opened the dialog is gone.
  const focusHeading = useCallback(() => headingRef.current, []);
  const mustSignIn = expired || proof === "sign-in-again";

  return (
    <section
      aria-labelledby="account-deletion-heading"
      className="space-y-4 rounded-[var(--lumen-radius-xl)] border border-[var(--tone-danger-border)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        ref={headingRef}
        id="account-deletion-heading"
        tabIndex={-1}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p className={cn("flex items-start gap-2", STATUS_TEXT_CLASS.warn)}>
        <StatusIcon status="warn" className="mt-0.5 h-4 w-4" />
        {t("irreversible")}
      </p>

      <Listed
        title={t("goesTitle")}
        items={[
          t("goes.decks"),
          t("goes.onYourDecks"),
          t("goes.elsewhere"),
          t("goes.apiKeys"),
        ]}
      />
      <Listed
        title={t("staysTitle")}
        items={[t("stays.replies"), t("stays.copies"), t("stays.browser")]}
      />

      <p>{t.rich("downloadFirst", { link: downloadLink })}</p>

      {mustSignIn && !asking ? (
        <GoogleProof email={email} />
      ) : (
        <Button
          variant="secondary"
          size="md"
          onClick={() => setAsking(true)}
          className={cn(
            TOUCH_MIN_HEIGHT,
            "border-[var(--tone-danger-border)] text-[var(--tone-danger)] hover:border-[var(--tone-danger)] hover:text-[var(--tone-danger)]"
          )}
        >
          <Trash2 className="h-4 w-4" aria-hidden="true" />
          {t("button")}
        </Button>
      )}
      {asking && (
        <DeleteAccountDialog
          accountId={accountId}
          needsPassword={proof === "password"}
          onSignInExpired={() => setExpired(true)}
          onClose={() => setAsking(false)}
          returnFocusFallback={focusHeading}
        />
      )}
    </section>
  );
}

function Listed({
  title,
  items,
}: {
  readonly title: string;
  readonly items: readonly string[];
}) {
  return (
    <div className="space-y-1">
      <h3 className="font-medium text-[var(--text-primary)]">{title}</h3>
      <ul className="list-disc space-y-1 pl-5">
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </div>
  );
}

/** The `<link>` tag of `downloadFirst`: it moves to the download button above. */
function downloadLink(chunks: React.ReactNode) {
  return (
    <a
      href={`#${DOWNLOAD_BUTTON_ID}`}
      className="text-[var(--accent-text)] underline"
    >
      {chunks}
    </a>
  );
}

/** Asks for a new Google sign-in, which comes back to this page. */
function GoogleProof({ email }: { readonly email: string }) {
  const t = useTranslations("settings.account.deletion.google");
  const [failed, setFailed] = useState(false);

  const signInAgain = () => {
    setFailed(false);
    const callbackUrl = window.location.pathname;
    void afterOfflinePurge(() => signIn("google", { callbackUrl })).catch(() =>
      setFailed(true)
    );
  };

  return (
    <div className="max-w-sm space-y-3">
      <p className="[overflow-wrap:anywhere]">{t("explain", { email })}</p>
      <GoogleSignInButton onClick={signInAgain} />
      {failed && <ErrorLine className="text-sm">{t("failed")}</ErrorLine>}
    </div>
  );
}
