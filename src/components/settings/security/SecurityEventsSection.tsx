"use client";
/**
 * The account's security log on Settings → Security: its sign-ins, its changes
 * of what opens it, and the sessions its owner ended, for 90 days
 * (I-61 requirement 9.1).
 *
 * @module components/settings/security/SecurityEventsSection
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { TOUCH_MIN_HEIGHT } from "@/components/ui/target-size";
import {
  EVENTS_SHOWN_AT_MOST,
  type ListedEvent,
} from "@/lib/auth/account-security/security-contract";
import { usePlaceText } from "./use-place-text";

/** Lines shown before the player asks for the rest. */
const SHOWN_FIRST = 10;

/** Props of {@link SecurityEventsSection}. */
export interface SecurityEventsSectionProps {
  /** The newest first; null while the site does not keep them yet. */
  readonly events: readonly ListedEvent[] | null;
}

/** The section, inside the page's `<main>`. */
export function SecurityEventsSection({ events }: SecurityEventsSectionProps) {
  const t = useTranslations("settings.security.events");
  const { device, country, moment } = usePlaceText();
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? events : events?.slice(0, SHOWN_FIRST);
  const isCut = (events?.length ?? 0) >= EVENTS_SHOWN_AT_MOST;

  return (
    <section
      aria-labelledby="security-events-heading"
      className="space-y-3 rounded-[var(--lumen-radius-xl)] border border-[var(--line)] bg-[var(--surface)] p-4 text-sm text-[var(--text-secondary)] shadow-[var(--lumen-shadow-sm)]"
    >
      <h2
        id="security-events-heading"
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("heading")}
      </h2>
      <p>{events === null ? t("unavailable") : t("explain")}</p>
      {events?.length === 0 && <p>{t("empty")}</p>}
      <ul className="divide-y divide-[var(--line)] empty:hidden">
        {shown?.map((event, index) => (
          // Two sessions ended together leave two lines alike.
          <li key={`${event.at}-${index}`} className="space-y-0.5 py-2">
            <p className="font-medium text-[var(--text-primary)]">
              <EventName event={event} />
            </p>
            <p className="text-xs">
              {moment(event.at)}
              {" · "}
              {device(event)}
              {" · "}
              {country(event)}
            </p>
          </li>
        ))}
      </ul>
      {events !== null && !showsAll && events.length > SHOWN_FIRST && (
        <Button
          variant="secondary"
          onClick={() => setShowsAll(true)}
          className={TOUCH_MIN_HEIGHT}
        >
          {t("showAll", { count: events.length })}
        </Button>
      )}
      {showsAll && isCut && (
        <p>{t("onlyLatest", { count: EVENTS_SHOWN_AT_MOST })}</p>
      )}
    </section>
  );
}

/** What happened. */
function EventName({ event }: { readonly event: ListedEvent }) {
  const t = useTranslations("settings.security.events");
  switch (event.type) {
    case "sign-in":
      return t(`signIn.${event.method ?? "unknown"}`);
    case "session-ended":
      return t("sessionEnded");
    case "password-changed":
      return t("passwordChanged");
    case "passkey-added":
      return t("passkeyAdded");
    case "passkey-removed":
      return t("passkeyRemoved");
    case "passkey-refused":
      return t("passkeyRefused");
    case "google-linked":
      return t("googleLinked");
    case "email-verified":
      return t("emailVerified");
    case "two-step-on":
      return t("twoStepOn");
    case "two-step-off":
      return t("twoStepOff");
    case "recovery-codes-renewed":
      return t("recoveryCodesRenewed");
    case "recovery-code-used":
      return t("recoveryCodeUsed");
    case "second-step-failed":
      return t("secondStepFailed");
    default: {
      const unhandled: never = event.type;
      return unhandled;
    }
  }
}
