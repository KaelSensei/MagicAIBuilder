"use client";
/**
 * Google on Settings → Security: whether it opens the account, and the way to
 * link it (I-61 requirement 10.1). Linking leaves the page for Google's, which
 * sends the browser back here with what came of it.
 *
 * @module components/settings/security/GoogleSection
 */
import { useRef } from "react";
import { useTranslations } from "next-intl";
import { useProofRequest } from "@/components/settings/reauth/useProofRequest";
import { Button } from "@/components/ui/Button";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import { askToLinkGoogle, type LinkRefusal } from "./google-request";
import { useLinkOutcome } from "./useLinkOutcome";
import { useSecurityChange } from "./useSecurityChange";

/** Props of {@link GoogleSection}. */
export interface GoogleSectionProps {
  /** Whether a Google account opens this one. */
  readonly isLinked: boolean;
}

/** The section, inside the page's `<main>`. */
export function GoogleSection({ isLinked }: GoogleSectionProps) {
  const t = useTranslations("settings.security.google");
  const headingRef = useRef<HTMLHeadingElement>(null);
  const outcome = useLinkOutcome(headingRef);
  const { ask, dialog } = useProofRequest();
  const { busy, news, run } = useSecurityChange<LinkRefusal>({
    ask,
    // The browser leaves: nothing on this page is out of date.
    onChanged: () => undefined,
  });
  const link = () =>
    run({
      send: async () => {
        const outcomeOfAsking = await askToLinkGoogle();
        if (outcomeOfAsking.kind === "done") {
          globalThis.location.assign(outcomeOfAsking.done);
        }
        return outcomeOfAsking;
      },
      describe: () => t("leaving"),
    });
  // A new try says its own news.
  const cameBackWith = busy || news !== null ? null : outcome;

  return (
    <section
      aria-labelledby="google-heading"
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        ref={headingRef}
        id="google-heading"
        tabIndex={-1}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p>{isLinked ? t("linked") : t("explain")}</p>

      <output className="block text-[var(--text-primary)] empty:hidden">
        {news?.kind === "done" && news.message}
        {/* The address can say anything: the server has to agree. */}
        {cameBackWith === "linked" && isLinked && t("outcome.linked")}
      </output>
      {news?.kind === "refused" && (
        <ErrorLine className="text-sm">{t(`failure.${news.why}`)}</ErrorLine>
      )}
      {cameBackWith !== null && cameBackWith !== "linked" && (
        <ErrorLine className="text-sm">
          {t(`outcome.${cameBackWith}`)}
        </ErrorLine>
      )}

      {!isLinked && (
        <Button
          variant="secondary"
          size="md"
          aria-disabled={busy}
          onClick={() => !busy && void link()}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("link")}
        </Button>
      )}
      {dialog}
    </section>
  );
}
