"use client";
/**
 * The ways from My Decks to the two other lists of decks: the public decks the
 * player saved and the official precons.
 *
 * Deck building (ui). Without them a saved deck could be found again only from
 * the notice that follows the save, and the precons only from a precon.
 *
 * @module deck/DecksHomeLinks
 */
import { useTranslations } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";

const LINK_CLASS = cn(
  "inline-flex min-h-6 items-center text-sm text-[var(--accent-text)] underline underline-offset-4",
  TOUCH_MIN_HEIGHT
);

/** Saved decks, then the official precons, on one line. */
export function DecksHomeLinks() {
  const t = useTranslations("deck.home");
  return (
    <div className="flex flex-wrap items-center gap-x-5">
      <Link href="/saved-decks" className={LINK_CLASS}>
        {t("savedDecks")}
      </Link>
      <Link href="/precons" className={LINK_CLASS}>
        {t("officialPrecons")}
      </Link>
    </div>
  );
}
