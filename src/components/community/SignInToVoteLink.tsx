"use client";
/**
 * The way for a visitor to vote on the public decks of a commander.
 *
 * Community context (UI), above the rows of `CommanderDecksView`.
 *
 * @module community/SignInToVoteLink
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { useCallbackToThisPage } from "@/hooks/useCallbackToThisPage";
import { Link } from "@/i18n/navigation";
import { authPageHref } from "@/lib/auth/callback-url";

/**
 * Why the arrows of every row are disabled for a visitor, and the way to turn
 * them on. It is said once above the rows: a hover title on each control never
 * showed to touch or keyboard (I-64 requirement 4.5).
 */
export function SignInToVoteLink() {
  const t = useTranslations("deck.community");
  return (
    <Link
      href={authPageHref("/auth/signin", useCallbackToThisPage())}
      className={cn(
        "mb-2 inline-flex items-center text-sm text-[var(--accent-text)] underline",
        TOUCH_MIN_HEIGHT
      )}
    >
      {t("signInToVote")}
    </Link>
  );
}
