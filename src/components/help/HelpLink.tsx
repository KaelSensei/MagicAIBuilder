"use client";
/**
 * The one link into the help centre of an empty state or a "What's this" panel
 * (I-64 requirement 5.1).
 *
 * Site context, ui. It is named after the page it opens, which `help.link.to`
 * lists: `HelpLink.test.tsx` fails when that page does not exist or bears
 * another title, and a target without its title does not compile. It imports no
 * article and no glossary, so it weighs little on the page that holds it.
 *
 * @module components/help/HelpLink
 */
import { useTranslations, type Messages } from "next-intl";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { cn } from "@/components/ui/utils";
import { Link } from "@/i18n/navigation";

/** A page of the help centre, by what follows `/help/`: an article, or a word of the glossary. */
export type HelpTarget = Extract<keyof Messages["help"]["link"]["to"], string>;

interface HelpLinkProps {
  readonly to: HelpTarget;
  readonly className?: string;
}

/** "Help: {title}", in a new tab, so that what the player was doing stays open. */
export function HelpLink({ to, className }: HelpLinkProps) {
  const t = useTranslations();
  return (
    <Link
      href={`/help/${to}`}
      target="_blank"
      prefetch={false}
      className={cn(
        "inline-flex min-h-6 items-center text-sm text-[var(--text-secondary)] underline underline-offset-2 hover:text-[var(--text-primary)]",
        TOUCH_MIN_HEIGHT,
        className
      )}
    >
      <span>
        {t("help.link.label", { title: t(`help.link.to.${to}`) })}{" "}
        <span className="sr-only">{t("deck.ruleWhy.opensInNewTab")}</span>
      </span>
    </Link>
  );
}
