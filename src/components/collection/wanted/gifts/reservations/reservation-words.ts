"use client";
/**
 * The sentences about one reservation: how it stands, and why something was refused.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/gifts/reservations/reservation-words
 */
import { useLocale, useTranslations } from "next-intl";
import { formatLocalizedDate } from "@/i18n/number-format";
import { MAX_ACTIVE_PER_LIST } from "@/lib/collection/wanted/gifts/reservations/reservation";
import type { ReservationRefused } from "@/lib/collection/wanted/gifts/reservations/reservation-requests";
import type { GiverReservation } from "@/lib/collection/wanted/gifts/reservations/reservation-views";

/** The two ways to say it. */
export interface ReservationWords {
  /** @param resetAt - when the owner last cleared the list, for a reservation that was cleared */
  readonly standing: (
    reservation: GiverReservation,
    resetAt: string | null
  ) => string;
  readonly refusal: (refused: ReservationRefused) => string;
}

export function useReservationWords(): ReservationWords {
  const t = useTranslations("collection.giftPage.reservation");
  const locale = useLocale();
  const day = (iso: string | null) =>
    iso === null ? "" : formatLocalizedDate(locale, new Date(iso));
  return {
    standing: ({ standing, copies, until }, resetAt) => {
      switch (standing) {
        case "active":
          return t("standing.active", { copies, date: day(until) });
        case "bought":
          return t("standing.bought", { copies });
        case "reset":
          return t("standing.reset", { date: day(resetAt) });
        case "lapsed":
        case "void":
        case "released":
          return t(`standing.${standing}`);
        default: {
          const unhandled: never = standing;
          return unhandled;
        }
      }
    },
    refusal: ({ why, open }) => {
      switch (why) {
        case "taken":
          return open > 0
            ? t("refused.takenSome", { open })
            : t("refused.taken");
        case "limit":
          return t("refused.limit", { max: MAX_ACTIVE_PER_LIST });
        // The giver's own reservation is not found once it was given up elsewhere.
        case "notFound":
          return t("refused.over");
        default:
          return t(`refused.${why}`);
      }
    },
  };
}
