"use client";
/**
 * The question a gift page asks before it tells what is being bought (I-56 requirement 4.6), and the
 * places where the answer shows: one for the page, one under each card.
 *
 * Collection context (ui). The question is a courtesy to the list's owner, not a lock: a signed-in
 * owner is told nothing by the server, one who signed out can only be asked, and the page says so.
 * The rest of the reservations' code loads once somebody says that they are shopping, so that reading
 * the list costs nothing more.
 *
 * @module components/collection/wanted/gifts/reservations/GiftShopping
 */
import {
  createContext,
  use,
  useId,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { OnDemandFailure } from "@/components/ui/OnDemandFailure";
import { useOnDemandPart } from "@/hooks/useOnDemandPart";
import { onDemandPart } from "@/lib/async/on-demand-part";
import type { Gift } from "@/lib/collection/wanted/gifts/gift-page";
import {
  isShoppingFrom,
  noteShoppingFrom,
} from "@/lib/collection/wanted/gifts/reservations/giver-memory";

const reservationsCode = onDemandPart(
  "GiftReservations",
  () => import("./shopping-part")
);

interface Shopping {
  readonly token: string;
  /** `pressed` just now, `remembered` from before in this tab, or not said. */
  readonly said: "pressed" | "remembered" | null;
  readonly start: () => void;
}

const ShoppingContext = createContext<Shopping | null>(null);

function useShopping(): Shopping {
  const shopping = use(ShoppingContext);
  if (!shopping) throw new Error("No GiftShopping around this part");
  return shopping;
}

/** Nothing else writes the tab's memory while the page is open. */
const neverChanges = () => () => undefined;

/** Holds the visitor's answer for the parts of the page inside it. */
export function GiftShopping({
  token,
  children,
}: {
  /** The link's token. */
  readonly token: string;
  readonly children: ReactNode;
}) {
  const [isPressed, setIsPressed] = useState(false);
  const isRemembered = useSyncExternalStore(
    neverChanges,
    () => isShoppingFrom(token),
    () => false
  );
  const shopping = useMemo((): Shopping => {
    const before = isRemembered ? "remembered" : null;
    return {
      token,
      said: isPressed ? "pressed" : before,
      start: () => {
        noteShoppingFrom(token);
        setIsPressed(true);
      },
    };
  }, [token, isPressed, isRemembered]);
  return <ShoppingContext value={shopping}>{children}</ShoppingContext>;
}

/** The question; once it is answered, what is being bought from the page as a whole. */
export function ShoppingGate() {
  const t = useTranslations("collection.giftPage.shopping");
  const { token, said, start } = useShopping();
  const code = useOnDemandPart(reservationsCode, said !== null);
  const id = useId();

  const body = () => {
    if (said === null) {
      return (
        <>
          <p>{t("intro")}</p>
          <p id={`${id}-owner`}>{t("ownerWarning")}</p>
          <Button aria-describedby={`${id}-owner`} onClick={start}>
            {t("start")}
          </Button>
        </>
      );
    }
    switch (code.status) {
      case "ready":
        return (
          <code.value.ShoppingNews
            token={token}
            takesFocus={said === "pressed"}
          />
        );
      case "failed":
        return <OnDemandFailure onRetry={() => void reservationsCode.load()} />;
      default:
        return <output className="block">{t("loading")}</output>;
    }
  };

  return (
    <section
      aria-labelledby={id}
      className="max-w-prose space-y-3 rounded-[var(--radius-control)] border border-[var(--line)] bg-[var(--surface)] p-4"
    >
      <h2
        id={id}
        className="text-base font-semibold text-[var(--text-primary)]"
      >
        {t("title")}
      </h2>
      {body()}
    </section>
  );
}

/** Under a card: who is buying it, and the way to; nothing until the visitor says they are shopping. */
export function ReservationSlot({
  gift,
}: {
  readonly gift: Pick<Gift, "ref" | "cardName" | "copies">;
}) {
  const { token, said } = useShopping();
  const code = useOnDemandPart(reservationsCode, said !== null);
  return said !== null && code.status === "ready" ? (
    <code.value.GiftReservation token={token} gift={gift} />
  ) : null;
}
