"use client";
/**
 * What the collection page says when its requests fail: the collection could
 * not be read, or the session has ended.
 *
 * Collection context, page UI.
 *
 * @module components/collection/CollectionLoadNotice
 */
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { cardSurfaceClassName } from "@/components/ui/Card";
import { StatusIcon } from "@/components/ui/StatusIcon";
import { cn } from "@/components/ui/utils";
import { useCallbackToThisPage } from "@/hooks/useCallbackToThisPage";
import { authPageHref } from "@/lib/auth/callback-url";

/** The failure and its remedy, told at once. The rows already on the page stay. */
function CollectionNotice({
  message,
  children,
}: {
  readonly message: string;
  /** What the player can do about it. */
  readonly children: ReactNode;
}) {
  return (
    <div
      role="alert"
      className={cn(
        cardSurfaceClassName,
        "flex flex-wrap items-center gap-3 border-[var(--tone-warning-border)] p-4 text-sm"
      )}
    >
      <StatusIcon status="warn" className="h-5 w-5" />
      <span>{message}</span>
      {children}
    </div>
  );
}

/** The collection could not be read, and Try again. */
export function CollectionLoadNotice({
  onRetry,
}: {
  readonly onRetry: () => Promise<void>;
}) {
  const t = useTranslations("collection");
  return (
    <CollectionNotice message={t("loadFailed")}>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        onClick={() => void onRetry()}
      >
        <RefreshCw className="h-4 w-4" aria-hidden="true" />
        {t("retry")}
      </Button>
    </CollectionNotice>
  );
}

/** The session has ended, and the way to sign in and come back to this page. */
export function CollectionSessionNotice() {
  const t = useTranslations("collection");
  const callbackUrl = useCallbackToThisPage();
  return (
    <CollectionNotice message={t("sessionEnded")}>
      <ButtonLink
        href={authPageHref("/auth/signin", callbackUrl)}
        variant="secondary"
      >
        {t("signIn")}
      </ButtonLink>
    </CollectionNotice>
  );
}
