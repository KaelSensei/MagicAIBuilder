"use client";

import { useId } from "react";
import { Plus, Upload } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSession } from "next-auth/react";
import { SampleDeckButton } from "@/components/onboarding/SampleDeckButton";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { cn } from "@/components/ui/utils";
import { FIRST_SAMPLE_DECK } from "@/lib/onboarding/sample-decks";

/**
 * The landing's ways in, drawn twice. A visitor has three of equal weight, all
 * without an account: a blank guest deck, an import into it, a sample deck
 * (I-39 requirement 1.2). A signed-in player opens their decks, or a sample.
 * Split from the sections around it so that only these need the session in the
 * browser.
 *
 * @param props.className - spacing the section adds
 */
export function StartLink({ className }: { readonly className?: string }) {
  const t = useTranslations("landing.start");
  const noteId = useId();
  const { status } = useSession();
  const isLoggedIn = status === "authenticated";
  const sample = FIRST_SAMPLE_DECK;

  return (
    <div className={cn("flex shrink-0 flex-col gap-3", className)}>
      {/* One track size for all, the widest label's: equal weight is equal size. */}
      <div className="grid gap-3 sm:w-fit lg:auto-cols-fr lg:grid-flow-col">
        {isLoggedIn ? (
          <ButtonLink href="/decks" size="lg">
            {t("loggedIn")}
          </ButtonLink>
        ) : (
          <>
            <ButtonLink href="/builder/guest" variant="secondary" size="lg">
              <Plus className="h-4 w-4" aria-hidden="true" />
              {t("loggedOut")}
            </ButtonLink>
            <ButtonLink
              href="/builder/guest?start=import"
              variant="secondary"
              size="lg"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              {t("import")}
            </ButtonLink>
          </>
        )}
        <SampleDeckButton
          sample={sample}
          label={t("sample")}
          describedBy={noteId}
        />
      </div>
      <p className="max-w-[52ch] text-sm text-[var(--text-secondary)]">
        {isLoggedIn ? null : `${t("note")} `}
        <span id={noteId}>{t("sampleNote", { name: sample.name })}</span>
      </p>
    </div>
  );
}
