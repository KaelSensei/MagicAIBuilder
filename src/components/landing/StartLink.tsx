"use client";

import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { cn } from "@/components/ui/utils";

/**
 * The landing's one call to action, drawn twice: a visitor starts a guest
 * deck, and reads that it takes no account; a signed-in player opens their
 * decks. Split from the sections around it so that only this link needs the
 * session in the browser.
 *
 * @param props.className - spacing the section adds
 */
export function StartLink({ className }: { readonly className?: string }) {
  const t = useTranslations("landing");
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";

  return (
    <div
      className={cn(
        "flex shrink-0 flex-wrap items-center gap-x-5 gap-y-3",
        className
      )}
    >
      <ButtonLink href={isLoggedIn ? "/decks" : "/builder/guest"} size="lg">
        {isLoggedIn ? t("start.loggedIn") : t("start.loggedOut")}
      </ButtonLink>
      {isLoggedIn ? null : (
        <p className="text-sm text-[var(--text-secondary)]">
          {t("start.note")}
        </p>
      )}
    </div>
  );
}
