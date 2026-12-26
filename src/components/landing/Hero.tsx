import { useTranslations } from "next-intl";
import { OpeningHand } from "./OpeningHand";
import { StartLink } from "./StartLink";

/**
 * The page's opening: what the product is for, the way in, and a hand of seven
 * real cards to draw again.
 *
 * @returns the hero section
 */
export function Hero() {
  const t = useTranslations("landing");

  return (
    <section
      className="overflow-x-clip pt-14 md:pt-20"
      id="top"
      aria-labelledby="landing-title"
    >
      <div className="mx-auto max-w-[82rem] px-4 md:px-8">
        <h1
          id="landing-title"
          className="max-w-[16ch] text-[clamp(2.625rem,6.6vw,5.75rem)] leading-[0.98] font-medium tracking-[-0.045em] text-balance text-[var(--text-primary)]"
        >
          {t("hero.heading")}
        </h1>
        {/* Three equal starts leave the text its measure beside them from `xl` only. */}
        <div className="mt-7 flex flex-col gap-6 md:mt-9 xl:flex-row xl:items-end xl:justify-between xl:gap-12">
          <p className="max-w-[46ch] text-base leading-7 text-pretty text-[var(--text-secondary)] md:text-lg md:leading-8">
            {t("hero.subtitle")}
          </p>
          <StartLink />
        </div>
      </div>
      <OpeningHand />
    </section>
  );
}
