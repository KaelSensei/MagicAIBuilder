/**
 * How a session or an event words where and when it was, in the player's
 * language. What is not known is said to be unknown, never guessed.
 *
 * @module components/settings/security/use-place-text
 */
import { useFormatter, useLocale, useTranslations } from "next-intl";
import { browserName, systemName } from "@/lib/bug-report/device-names";

/** A browser, a system and a country, each null when unknown. */
export interface Place {
  readonly browser: string | null;
  readonly os: string | null;
  readonly country: string | null;
}

/** The words of a place and of a date. */
export interface PlaceText {
  /** Such as "Firefox on Windows". */
  readonly device: (place: Place) => string;
  /** Such as "France". */
  readonly country: (place: Place) => string;
  /** A date and time on this device's own clock. */
  readonly moment: (instant: string) => string;
}

/** The words in the language the page is in. */
export function usePlaceText(): PlaceText {
  const t = useTranslations("settings.security.place");
  const format = useFormatter();
  const locale = useLocale();
  return {
    device: ({ browser, os }) =>
      t("device", {
        browser: browserName(browser) ?? t("unknownBrowser"),
        system: systemName(os) ?? t("unknownSystem"),
      }),
    country: ({ country }) =>
      country === null
        ? t("unknownCountry")
        : (new Intl.DisplayNames(locale, { type: "region" }).of(country) ??
          country),
    moment: (instant) =>
      format.dateTime(new Date(instant), {
        dateStyle: "medium",
        timeStyle: "short",
        // The page was rendered on a server, whose time zone is not the reader's.
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      }),
  };
}
