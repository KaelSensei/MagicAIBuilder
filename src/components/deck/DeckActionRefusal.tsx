"use client";
/**
 * Why an action of a deck's reading page did nothing, under the button that
 * was pressed: the copy, the bookmark or the link it did not make (I-08).
 *
 * Deck sharing (ui), shared by the public deck page and the share page. Each
 * line is an alert, so a screen reader hears the answer to the press. An
 * action that needs an account offers one and a sign-in; both bring the reader
 * back to the page, in its language.
 *
 * @module components/deck/DeckActionRefusal
 */
import type { ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { cn } from "@/components/ui/utils";
import { getPathname, Link, usePathname } from "@/i18n/navigation";
import { authPageHref, sanitizeCallbackUrl } from "@/lib/auth/callback-url";
import type { DeckRequestFailure } from "@/lib/deck/deck-request-failure";

interface DeckActionFailureProps {
  readonly children: ReactNode;
  readonly className?: string;
}

/** One line that says what was not done. */
export function DeckActionFailure({
  children,
  className,
}: DeckActionFailureProps) {
  return (
    <p
      role="alert"
      className={cn("text-xs text-[var(--tone-danger)]", className)}
    >
      {children}
    </p>
  );
}

/** At least 44 px high under a finger (I-117 requirement 6.1). */
const AUTH_LINK_CLASS =
  "inline-flex items-center font-medium text-[var(--accent-text)] underline underline-offset-4 hover:no-underline [@media(pointer:coarse)]:min-h-11";

interface AccountRequiredProps {
  /** What needs an account, as a sentence. */
  readonly message: string;
  readonly className?: string;
}

/** Says an action needs an account, with the way to create one and to sign in. */
export function AccountRequired({ message, className }: AccountRequiredProps) {
  const t = useTranslations("deck.fork");
  // The auth forms open the callback as a raw address, so it carries the
  // locale's prefix, which `usePathname` leaves out.
  const page = getPathname({ href: usePathname(), locale: useLocale() });
  const callbackUrl = sanitizeCallbackUrl(page);

  return (
    <div
      role="alert"
      className={cn("text-xs text-[var(--text-secondary)]", className)}
    >
      <p>{message}</p>
      <p className="mt-1 flex flex-wrap gap-x-4">
        <Link
          href={authPageHref("/auth/signup", callbackUrl)}
          className={AUTH_LINK_CLASS}
        >
          {t("signUp")}
        </Link>
        <Link
          href={authPageHref("/auth/signin", callbackUrl)}
          className={AUTH_LINK_CLASS}
        >
          {t("signIn")}
        </Link>
      </p>
    </div>
  );
}

interface ForkRefusalNoticeProps {
  readonly reason: DeckRequestFailure;
  readonly className?: string;
}

/**
 * Why the deck was not copied. `missing` is the fork route's 404, which it
 * answers for every deck that is not public: a share link opens those too.
 */
export function ForkRefusalNotice({
  reason,
  className,
}: ForkRefusalNoticeProps) {
  const t = useTranslations("deck.fork");
  switch (reason) {
    case "signed-out":
      return (
        <AccountRequired message={t("accountRequired")} className={className} />
      );
    case "missing":
      return (
        <DeckActionFailure className={className}>
          {t("notPublic")}
        </DeckActionFailure>
      );
    case "failed":
      return (
        <DeckActionFailure className={className}>
          {t("failed")}
        </DeckActionFailure>
      );
    default: {
      const unreachable: never = reason;
      return unreachable;
    }
  }
}
