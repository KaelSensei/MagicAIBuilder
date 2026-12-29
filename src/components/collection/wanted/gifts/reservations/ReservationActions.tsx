"use client";
/**
 * What a giver may do with one of their reservations, as it stands.
 *
 * Collection context (ui), presentational. Each button's name ends with its card's, which the page
 * shows above it.
 *
 * @module components/collection/wanted/gifts/reservations/ReservationActions
 */
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import {
  RESERVATION_DAYS,
  type ReservationChange,
  type ReservationStanding,
} from "@/lib/collection/wanted/gifts/reservations/reservation";

/** A button about one card. */
export function CardButton({
  label,
  card,
  isBusy,
  isMain = false,
  onClick,
}: {
  readonly label: string;
  /** The card's name, for those who hear the buttons one by one. */
  readonly card: string;
  readonly isBusy: boolean;
  readonly isMain?: boolean;
  readonly onClick: () => void;
}) {
  const t = useTranslations("collection.giftPage.reservation");
  return (
    <Button
      variant={isMain ? "primary" : "secondary"}
      aria-label={t("about", { action: label, card })}
      aria-disabled={isBusy}
      className="aria-disabled:opacity-50"
      onClick={onClick}
    >
      {label}
    </Button>
  );
}

export function ReservationActions({
  standing,
  card,
  isBusy,
  onChange,
}: {
  readonly standing: ReservationStanding;
  readonly card: string;
  readonly isBusy: boolean;
  readonly onChange: (change: ReservationChange) => void;
}) {
  const t = useTranslations("collection.giftPage.reservation");
  const shared = { card, isBusy };
  const release = (label: string) => (
    <CardButton {...shared} label={label} onClick={() => onChange("release")} />
  );
  const buttons = () => {
    switch (standing) {
      case "active":
        return (
          <>
            <CardButton
              {...shared}
              isMain
              label={t("bought")}
              onClick={() => onChange("bought")}
            />
            <CardButton
              {...shared}
              label={t("renew", { days: RESERVATION_DAYS })}
              onClick={() => onChange("renew")}
            />
            {release(t("release"))}
          </>
        );
      case "bought":
        return release(t("undo"));
      case "lapsed":
      case "void":
      case "reset":
        return release(t("forget"));
      case "released":
        return null;
      default: {
        const unhandled: never = standing;
        return unhandled;
      }
    }
  };
  return <div className="flex flex-wrap gap-2 empty:hidden">{buttons()}</div>;
}
