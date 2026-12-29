"use client";
/**
 * What the gift page says as a whole once its visitor is shopping: how to reserve, that the owner
 * cleared the reservations, or why nothing can be told.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/gifts/reservations/ShoppingNews
 */
import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { formatLocalizedDate } from "@/i18n/number-format";
import { RESERVATION_DAYS } from "@/lib/collection/wanted/gifts/reservations/reservation";
import type { ReservationRefusal } from "@/lib/collection/wanted/gifts/reservations/reservation-requests";
import { SpokenLine } from "./SpokenLine";
import { useGiftMarks } from "./use-gift-marks";

/** The sentences there are for marks that could not be read. */
function unreadText(why: ReservationRefusal) {
  switch (why) {
    case "own":
    case "closed":
    case "notReady":
    case "tooMany":
      return why;
    default:
      return "failed";
  }
}

export function ShoppingNews({
  token,
  takesFocus,
}: {
  readonly token: string;
  /** Whether the visitor just pressed for it. */
  readonly takesFocus: boolean;
}) {
  const t = useTranslations("collection.giftPage.shopping");
  const locale = useLocale();
  const { marks, unread, refresh } = useGiftMarks(token);
  const [isRetried, setIsRetried] = useState(false);
  const turn = takesFocus || isRetried ? 1 : 0;

  if (unread) {
    // An own list and a dead link answer the same each time.
    const canRetry = unread !== "own" && unread !== "closed";
    return (
      <>
        <SpokenLine turn={turn}>{t(unreadText(unread))}</SpokenLine>
        {canRetry && (
          <Button
            variant="secondary"
            onClick={() => {
              setIsRetried(true);
              refresh();
            }}
          >
            {t("retry")}
          </Button>
        )}
      </>
    );
  }
  if (!marks) return <output className="block">{t("loading")}</output>;
  return (
    <>
      <SpokenLine turn={turn}>{t("started")}</SpokenLine>
      <p>{t("howTo", { days: RESERVATION_DAYS })}</p>
      {marks.resetAt && (
        <p>
          {t("reset", {
            date: formatLocalizedDate(locale, new Date(marks.resetAt)),
          })}
        </p>
      )}
      <ButtonLink href="/wishlist/manage" variant="secondary" prefetch={false}>
        {t("mine")}
      </ButtonLink>
    </>
  );
}
