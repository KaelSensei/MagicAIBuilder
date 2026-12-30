"use client";
/**
 * One card of a gift page for somebody who is shopping: whether it is being bought, the way to reserve
 * it, and what they may do with their own reservation (I-56 requirements 4.1 to 4.4).
 *
 * Collection context (ui). It never says who else is buying, nor whether they bought it yet.
 *
 * @module components/collection/wanted/gifts/reservations/GiftReservation
 */
import { useState } from "react";
import { useTranslations } from "next-intl";
import { WordSelect } from "@/components/collection/wanted/form-fields";
import type { Gift } from "@/lib/collection/wanted/gifts/gift-page";
import {
  ensureGiftKey,
  giftKey,
  noteKeyShown,
  wasKeyShown,
} from "@/lib/collection/wanted/gifts/reservations/giver-memory";
import type { ReservationChange } from "@/lib/collection/wanted/gifts/reservations/reservation";
import {
  changeReservation,
  reserveGift,
  type ReservationRefused,
} from "@/lib/collection/wanted/gifts/reservations/reservation-requests";
import type {
  GiftMark,
  GiverReservation,
} from "@/lib/collection/wanted/gifts/reservations/reservation-views";
import { KeepLink } from "./KeepLink";
import { CardButton, ReservationActions } from "./ReservationActions";
import { useReservationWords } from "./reservation-words";
import { SpokenLine } from "./SpokenLine";
import { useGiftMarks } from "./use-gift-marks";
import { useOneAtATime } from "./use-one-at-a-time";

type ShownGift = Pick<Gift, "ref" | "cardName" | "copies">;

/** The number of copies to take, when there is a choice, and the button that takes them. */
function BuyCopies({
  card,
  open,
  isBusy,
  onBuy,
}: {
  readonly card: string;
  /** From 1. */
  readonly open: number;
  readonly isBusy: boolean;
  readonly onBuy: (copies: number) => void;
}) {
  const t = useTranslations("collection.giftPage.reservation");
  const [chosen, setChosen] = useState(1);
  const copies = Math.min(chosen, open);
  return (
    <div className="flex flex-wrap items-end gap-3">
      {open > 1 && (
        <WordSelect
          label={t("howMany")}
          value={String(copies)}
          words={Array.from({ length: open }, (_, nth) => String(nth + 1))}
          textOf={(word) => word}
          onChange={(word) => setChosen(Number(word))}
        />
      )}
      <CardButton
        isMain
        label={t("buy")}
        card={card}
        isBusy={isBusy}
        onClick={() => onBuy(copies)}
      />
    </div>
  );
}

export function GiftReservation({
  token,
  gift,
}: {
  readonly token: string;
  readonly gift: ShownGift;
}) {
  const t = useTranslations("collection.giftPage.reservation");
  const words = useReservationWords();
  const { marks, settle } = useGiftMarks(token);
  const [isBusy, run] = useOneAtATime();
  const [news, setNews] = useState({ turn: 0, text: "" });
  const [showsLink, setShowsLink] = useState(false);
  if (!marks) return null;

  const mark: GiftMark = marks.marks.find((one) => one.gift === gift.ref) ?? {
    gift: gift.ref,
    open: gift.copies,
    yours: null,
  };
  const say = (text: string) =>
    setNews(({ turn }) => ({ turn: turn + 1, text }));

  const refuse = (refused: ReservationRefused) => {
    say(words.refusal(refused));
    settle(refused.why === "taken" ? { ...mark, open: refused.open } : mark);
  };
  const take = (yours: GiverReservation) => {
    const mine = mark.yours?.copies ?? 0;
    const holds = yours.standing === "active" || yours.standing === "bought";
    const open = mark.open + mine - (holds ? yours.copies : 0);
    say(words.standing(yours, marks.resetAt));
    settle({ ...mark, open, yours: holds ? yours : null });
  };

  const buy = (copies: number) =>
    run(async () => {
      const wish = { gift: gift.ref, copies };
      const answer = await reserveGift(token, ensureGiftKey(), wish);
      if (answer.kind === "refused") return refuse(answer);
      take(answer.reservation);
      if (answer.keptBy === "browser" && !wasKeyShown()) {
        noteKeyShown();
        setShowsLink(true);
      }
    });
  const changeTo = ({ id }: GiverReservation, change: ReservationChange) =>
    run(async () => {
      const answer = await changeReservation(id, giftKey(), change);
      if (answer.kind === "refused") return refuse(answer);
      take(answer.reservation);
    });

  const { yours, open } = mark;
  const present = () => {
    if (yours) return words.standing(yours, marks.resetAt);
    if (open === 0) return t("taken");
    return open < gift.copies ? t("open", { count: open }) : null;
  };
  return (
    <div className="mt-3 space-y-3 text-sm">
      <SpokenLine turn={news.turn}>
        {news.turn > 0 ? news.text : present()}
      </SpokenLine>
      {yours && (
        <ReservationActions
          standing={yours.standing}
          card={gift.cardName}
          isBusy={isBusy}
          onChange={(change) => void changeTo(yours, change)}
        />
      )}
      {!yours && open > 0 && (
        <BuyCopies
          card={gift.cardName}
          open={open}
          isBusy={isBusy}
          onBuy={(copies) => void buy(copies)}
        />
      )}
      {showsLink && <KeepLink />}
    </div>
  );
}
