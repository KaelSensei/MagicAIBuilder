"use client";
/**
 * What is being bought from a gift page, read once for all its cards.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/gifts/reservations/use-gift-marks
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { giftKey } from "@/lib/collection/wanted/gifts/reservations/giver-memory";
import {
  fetchGiftMarks,
  ReservationsUnread,
  type ReservationRefusal,
} from "@/lib/collection/wanted/gifts/reservations/reservation-requests";
import type {
  GiftMark,
  GiftMarks,
} from "@/lib/collection/wanted/gifts/reservations/reservation-views";

/** The marks, and what a card does with its own. */
export interface GiftMarksState {
  /** Undefined until they are read. */
  readonly marks: GiftMarks | undefined;
  /** Why they could not be read, or null. */
  readonly unread: ReservationRefusal | null;
  readonly refresh: () => void;
  /** Puts what the server just said of a card in place, then reads them all again behind it. */
  readonly settle: (mark: GiftMark) => void;
}

/** @param token - the page's link */
export function useGiftMarks(token: string): GiftMarksState {
  const client = useQueryClient();
  const queryKey = ["gift-marks", token];
  const { data, error, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchGiftMarks(token, giftKey()),
    retry: false,
  });
  const why = error instanceof ReservationsUnread ? error.why : "failed";
  return {
    marks: data,
    unread: error && !data && !isFetching ? why : null,
    refresh: () => void refetch(),
    settle: (mark) => {
      client.setQueryData<GiftMarks>(
        queryKey,
        (known) =>
          known && {
            ...known,
            marks: [
              ...known.marks.filter(({ gift }) => gift !== mark.gift),
              mark,
            ],
          }
      );
      void client.invalidateQueries({ queryKey });
    },
  };
}
