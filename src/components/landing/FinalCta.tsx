import { useTranslations } from "next-intl";
import { StartLink } from "./StartLink";

/**
 * Closes the page with the question a player arrives with, and the way in.
 *
 * @returns the closing call to action
 */
export function FinalCta() {
  const t = useTranslations("landing");

  return (
    <section
      className="mx-auto max-w-[82rem] px-4 py-24 md:px-8 md:py-36"
      aria-labelledby="cta-title"
    >
      <h2
        id="cta-title"
        className="max-w-[18ch] text-[clamp(2.25rem,4.8vw,4.25rem)] leading-none font-medium tracking-[-0.04em] text-balance text-[var(--text-primary)]"
      >
        {t("cta.heading")}
      </h2>
      <StartLink className="mt-8" />
    </section>
  );
}
