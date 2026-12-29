"use client";
/**
 * A giver's own reservations, list by list, and what they may still do with each (I-56 requirement
 * 4.4), also when the list's page no longer opens for them.
 *
 * Collection context (ui). A list has no name here, as it has none on its page.
 *
 * @module components/collection/wanted/gifts/reservations/ManageReservations
 */
import { useId, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { ButtonLink } from "@/components/ui/ButtonLink";
import { ErrorLine } from "@/components/ui/ErrorLine";
import { formatLocalizedDate } from "@/i18n/number-format";
import type { ReservationChange } from "@/lib/collection/wanted/gifts/reservations/reservation";
import {
  changeReservation,
  type ReservationRefusal,
} from "@/lib/collection/wanted/gifts/reservations/reservation-requests";
import type {
  HeldCard,
  HeldLink,
  HeldList,
} from "@/lib/collection/wanted/gifts/reservations/reservation-views";
import { ReservationActions } from "./ReservationActions";
import { useReservationWords } from "./reservation-words";
import { SpokenLine } from "./SpokenLine";
import { useHeldLists, type HeldListsState } from "./use-held-lists";
import { useOneAtATime } from "./use-one-at-a-time";

type Changing = Pick<HeldListsState, "key" | "settle">;

function HeldReservation({
  held,
  resetAt,
  changing: { key, settle },
}: {
  readonly held: HeldCard;
  readonly resetAt: string | null;
  readonly changing: Changing;
}) {
  const t = useTranslations("collection.giftPage.manage");
  const locale = useLocale();
  const words = useReservationWords();
  const nameId = useId();
  const [isBusy, run] = useOneAtATime();
  const [news, setNews] = useState<{ turn: number; refusal: string | null }>({
    turn: 0,
    refusal: null,
  });

  const changeTo = (change: ReservationChange) =>
    run(async () => {
      const answer = await changeReservation(held.id, key, change);
      const isRefused = answer.kind === "refused";
      if (!isRefused) settle(answer.reservation);
      setNews(({ turn }) => ({
        turn: turn + 1,
        refusal: isRefused ? words.refusal(answer) : null,
      }));
    });

  const since = formatLocalizedDate(locale, new Date(held.since));
  return (
    <li aria-labelledby={nameId} className="space-y-2 py-5">
      <h3
        id={nameId}
        className="text-base font-semibold break-words text-[var(--text-primary)]"
      >
        {held.card}
      </h3>
      <SpokenLine turn={news.turn}>
        {news.refusal ?? words.standing(held, resetAt)}
      </SpokenLine>
      <p>{t("since", { date: since })}</p>
      <ReservationActions
        standing={held.standing}
        card={held.card}
        isBusy={isBusy}
        onChange={(change) => void changeTo(change)}
      />
    </li>
  );
}

/** The way back to the list, or why there is none. */
function BackToList({ link }: { readonly link: HeldLink }) {
  const t = useTranslations("collection.giftPage.manage");
  if (link.state !== "same") return <p>{t(link.state)}</p>;
  return (
    <ButtonLink href={link.path} variant="secondary" prefetch={false}>
      {t("same")}
    </ButtonLink>
  );
}

function HeldListSection({
  list,
  nth,
  changing,
}: {
  readonly list: HeldList;
  /** From 1: all a list may be called. */
  readonly nth: number;
  readonly changing: Changing;
}) {
  const t = useTranslations("collection.giftPage.manage");
  const id = useId();
  return (
    <section aria-labelledby={id} className="space-y-3">
      <h2 id={id} className="text-lg font-semibold text-[var(--text-primary)]">
        {t("list", { number: nth })}
      </h2>
      <BackToList link={list.link} />
      <ul className="divide-y divide-[var(--line)] border-t border-[var(--line)]">
        {list.reservations.map((held) => (
          <HeldReservation
            key={held.id}
            held={held}
            resetAt={list.resetAt}
            changing={changing}
          />
        ))}
      </ul>
    </section>
  );
}

function Unread({
  why,
  onRetry,
}: {
  readonly why: ReservationRefusal;
  readonly onRetry: () => void;
}) {
  const t = useTranslations("collection.giftPage");
  const text = () => {
    switch (why) {
      case "tooMany":
      case "notReady":
        return t(`shopping.${why}`);
      default:
        return t("manage.failed");
    }
  };
  return (
    <div className="space-y-3">
      <ErrorLine className="text-sm">{text()}</ErrorLine>
      <Button variant="secondary" onClick={onRetry}>
        {t("shopping.retry")}
      </Button>
    </div>
  );
}

export function ManageReservations() {
  const t = useTranslations("collection.giftPage.manage");
  const { lists, unread, refresh, key, settle } = useHeldLists();
  if (unread) return <Unread why={unread} onRetry={refresh} />;
  if (!lists) return <output className="block">{t("loading")}</output>;
  if (lists.length === 0) return <p>{t("none")}</p>;
  return (
    <div className="space-y-10">
      {lists.map((list, index) => (
        <HeldListSection
          // The order is the server's, and a change keeps it.
          key={list.reservations[0]?.id}
          list={list}
          nth={index + 1}
          changing={{ key, settle }}
        />
      ))}
    </div>
  );
}
