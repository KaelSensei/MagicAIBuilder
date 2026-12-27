"use client";
/**
 * The way back into an ended session that leaves this page, and what waits in it, open.
 *
 * Deck building (ui), loaded with `BuildScreen`.
 *
 * @module builder/builds/SignInAgainLink
 */
import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { useCallbackToThisPage } from "@/hooks/useCallbackToThisPage";
import { authPageHref } from "@/lib/auth/callback-url";

/** Opens the sign-in page in a new tab. */
export function SignInAgainLink() {
  const t = useTranslations("builder.builds.screen");
  return (
    <ButtonLink
      href={authPageHref("/auth/signin", useCallbackToThisPage())}
      target="_blank"
      variant="secondary"
    >
      {t("signIn")}
    </ButtonLink>
  );
}
