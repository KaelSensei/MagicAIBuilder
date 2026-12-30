"use client";
/**
 * What a giver reserved, read with the key of their private link, or else with the one their browser
 * keeps; a signed-in giver's account counts too.
 *
 * Collection context (ui).
 *
 * @module components/collection/wanted/gifts/reservations/use-held-lists
 */
import { useEffect, useSyncExternalStore } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { isGiftKey } from "@/lib/collection/wanted/gifts/reservations/gift-key";
import {
  giftKey,
  keepGiftKey,
} from "@/lib/collection/wanted/gifts/reservations/giver-memory";
import {
  fetchHeldLists,
  ReservationsUnread,
  type ReservationRefusal,
} from "@/lib/collection/wanted/gifts/reservations/reservation-requests";
import type {
  GiverReservation,
  HeldList,
} from "@/lib/collection/wanted/gifts/reservations/reservation-views";

/** A giver's lists, and the way to follow a change. */
export interface HeldListsState {
  /** Undefined until they are read. */
  readonly lists: readonly HeldList[] | undefined;
  /** Why they could not be read, or null. */
  readonly unread: ReservationRefusal | null;
  readonly refresh: () => void;
  /** The key the page works with; null for an account, or for a stranger. */
  readonly key: string | null;
  /** Puts a changed reservation in place of what it was. */
  readonly settle: (changed: GiverReservation) => void;
}

function onHashChange(listen: () => void): () => void {
  globalThis.addEventListener("hashchange", listen);
  return () => globalThis.removeEventListener("hashchange", listen);
}

export function useHeldLists(): HeldListsState {
  const client = useQueryClient();
  // Null on the server, which never receives the part after the `#`.
  const hash = useSyncExternalStore(
    onHashChange,
    () => globalThis.location.hash.slice(1),
    () => null
  );
  const linked = isGiftKey(hash) ? hash : null;
  useEffect(() => {
    if (linked !== null) keepGiftKey(linked);
  }, [linked]);
  const key = hash === null ? null : (linked ?? giftKey());

  const queryKey = ["gift-reservations", key];
  const { data, error, isFetching, refetch } = useQuery({
    queryKey,
    queryFn: () => fetchHeldLists(key),
    enabled: hash !== null,
    retry: false,
    // One that was just given up stays on screen until the page is opened again.
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    gcTime: 0,
  });
  const why = error instanceof ReservationsUnread ? error.why : "failed";
  return {
    lists: data,
    unread: error && !data && !isFetching ? why : null,
    refresh: () => void refetch(),
    key,
    settle: (changed) => {
      client.setQueryData<readonly HeldList[]>(queryKey, (known) =>
        known?.map((list) => ({
          ...list,
          reservations: list.reservations.map((one) =>
            one.id === changed.id ? { ...one, ...changed } : one
          ),
        }))
      );
    },
  };
}
