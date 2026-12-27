"use client";
/**
 * Why there is no printing review, and what to do about it (I-57 slice 9).
 *
 * @module deck/PrintingReviewFailure
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { useCallbackToThisPage } from "@/hooks/useCallbackToThisPage";
import { reviewFailureOf } from "@/hooks/usePrintingReview";
import { authPageHref } from "@/lib/auth/callback-url";

/** Signing in again helps an ended session; another try helps the rest. */
export function PrintingReviewFailure({
  error,
  onRetry,
}: {
  readonly error: unknown;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("deck.printingRule");
  const tAccount = useTranslations("deck.ai.account");
  const callbackUrl = useCallbackToThisPage();
  const failure = reviewFailureOf(error);
  return (
    <div className="space-y-4 pb-5">
      <ErrorLine className="text-sm">{t(`errors.${failure}`)}</ErrorLine>
      {failure === "signedOut" ? (
        <ButtonLink href={authPageHref("/auth/signin", callbackUrl)}>
          {tAccount("signIn")}
        </ButtonLink>
      ) : (
        <Button variant="secondary" onClick={onRetry}>
          {t("lookAgain")}
        </Button>
      )}
    </div>
  );
}
